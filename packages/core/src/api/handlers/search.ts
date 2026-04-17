import { Request } from "express";
import type { BaseModel } from "../../model/BaseModel";
import type { ApiOptions, PaginatedResponse } from "../types";
import { DomainEngine } from "../../domain";
import type { Domain, DomainExpression } from "../../domain/types";
import { ModelRegistry } from "../../model/registry";
import { expandForeignKeys } from "./list";

// ── Types ──────────────────────────────────────────────────────────

interface FilterCondition {
  field: string;
  operator: string;
  value: any;
}

interface FilterGroup {
  operator: "AND" | "OR";
  conditions: FilterCondition[];
  groups: FilterGroup[];
}

interface SearchRequest {
  /** Text search query — searches across all text-type fields */
  search?: string;
  /** Advanced filter group — server converts to domain expression */
  filters?: FilterGroup;
  /** Raw domain expression (backward compat) */
  domain?: Domain;
  /** Whether to include cross-model relational search results */
  crossModel?: boolean;
  /** Pagination */
  page?: number;
  limit?: number;
  /** Sorting: field name, prefix with '-' for DESC */
  sort?: string;
  /** Predefined filter domain (from quick filters) */
  quickDomain?: Domain;
  /** Field-level auto-filter values */
  autoFilters?: Record<string, any>;
}

interface CrossModelResult {
  field: string;
  fieldLabel: string;
  relation: string;
  records: Array<{ id: string; displayName: string }>;
}

interface SearchResponse extends PaginatedResponse {
  crossModelResults?: CrossModelResult[];
}

// ── FilterGroup → Domain conversion ──────────────────────────────

/**
 * Convert a FilterGroup into a domain expression (server-side).
 * Mirrors the client-side buildAdvancedDomain but runs on the server.
 */
function filterGroupToDomain(group: FilterGroup): DomainExpression | null {
  const parts: DomainExpression[] = [];

  // Convert conditions to domain tuples
  for (const condition of group.conditions) {
    if (!condition.field) continue;
    const op = condition.operator;

    if (op === "is null") {
      parts.push([condition.field, "=", null] as any);
    } else if (op === "is not null") {
      parts.push([condition.field, "!=", null] as any);
    } else {
      // Skip if no value provided (unless nullary)
      if (condition.value === "" || condition.value === undefined) continue;

      // Wrap ilike/not ilike values with % wildcards for "contains" semantics
      if (op === "ilike" || op === "not ilike") {
        const val = String(condition.value);
        const wrapped = val.includes("%") ? val : `%${val}%`;
        parts.push([condition.field, op, wrapped] as any);
      } else {
        parts.push([condition.field, op, condition.value] as any);
      }
    }
  }

  // Convert sub-groups recursively
  for (const subGroup of group.groups) {
    const subDomain = filterGroupToDomain(subGroup);
    if (subDomain) parts.push(subDomain);
  }

  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0] ?? null;

  if (group.operator === "OR") {
    return { OR: parts };
  }
  return { AND: parts };
}

/**
 * Build auto-filter domain from field=value map.
 */
function autoFiltersToDomain(
  autoFilters: Record<string, any>,
): DomainExpression[] {
  const parts: DomainExpression[] = [];
  for (const [field, value] of Object.entries(autoFilters)) {
    if (!value || value === "__all__") continue;
    if (value === "__true__") {
      parts.push([field, "=", true] as any);
    } else if (value === "__false__") {
      parts.push([field, "=", false] as any);
    } else {
      parts.push([field, "=", value] as any);
    }
  }
  return parts;
}

/**
 * Build text search domain: OR across all searchable text fields.
 */
function buildTextSearchDomain(
  modelClass: typeof BaseModel,
  term: string,
): DomainExpression | null {
  if (!term) return null;

  const schema = (modelClass as any).schema || {};
  const textTypes = [
    "string",
    "text",
    "char",
    "varchar",
    "email",
    "url",
    "phone",
    "slug",
  ];
  const searchFields: string[] =
    (modelClass as any).searchFields ||
    Object.entries(schema)
      .filter(
        ([k, d]: [string, any]) =>
          textTypes.includes(d.type) && k !== "password",
      )
      .map(([k]) => k);

  if (searchFields.length === 0) return null;

  return {
    OR: searchFields.map((f: string) => [f, "ilike", `%${term}%`] as any),
  };
}

/**
 * Merge multiple domain expressions into a single AND domain.
 */
function combineDomains(
  ...domains: (DomainExpression | Domain | null | undefined)[]
): Domain | undefined {
  const parts: DomainExpression[] = [];

  for (const d of domains) {
    if (!d) continue;
    if (DomainEngine.isEmpty(d)) continue;

    if (Array.isArray(d)) {
      // Check if this is a single domain leaf tuple (e.g., ['field', 'op', 'value'])
      // vs an array of domain expressions (e.g., [['f1','op1','v1'], ['f2','op2','v2']])
      if (
        d.length >= 2 &&
        d.length <= 3 &&
        typeof d[0] === "string" &&
        typeof d[1] === "string"
      ) {
        parts.push(d as DomainExpression);
      } else {
        for (const item of d) {
          parts.push(item as DomainExpression);
        }
      }
    } else {
      parts.push(d as DomainExpression);
    }
  }

  if (parts.length === 0) return undefined;
  if (parts.length === 1) return parts;
  return { AND: parts } as Domain;
}

// ── Cross-Model Search ───────────────────────────────────────────

async function searchRelatedModels(
  modelClass: typeof BaseModel,
  term: string,
  limit: number = 5,
): Promise<CrossModelResult[]> {
  const schema = (modelClass as any).schema || {};
  const allModels = ModelRegistry.getAllModels();
  const results: CrossModelResult[] = [];

  // Find many2one fields that reference other models
  const relationFields: Array<{ field: string; label: string; table: string }> =
    [];
  for (const [field, def] of Object.entries(schema) as [string, any][]) {
    if (
      (def.type === "many2one" || def.type === "relation") &&
      def.reference?.table &&
      field !== "id"
    ) {
      relationFields.push({
        field,
        label: def.string || field,
        table: def.reference.table,
      });
    }
  }

  // Search each related model in parallel
  const promises = relationFields.map(async ({ field, label, table }) => {
    const RelatedModel = allModels.get(table);
    if (!RelatedModel) return null;

    const relSchema = (RelatedModel as any).schema || {};
    const textTypes = [
      "string",
      "text",
      "char",
      "varchar",
      "email",
      "url",
      "phone",
      "slug",
    ];
    const searchFields: string[] =
      (RelatedModel as any).searchFields ||
      Object.entries(relSchema)
        .filter(
          ([k, d]: [string, any]) =>
            textTypes.includes(d.type) && k !== "password",
        )
        .map(([k]) => k);

    if (searchFields.length === 0) return null;

    const searchDomain: Domain = {
      OR: searchFields.map((f: string) => [f, "ilike", `%${term}%`] as any),
    };

    try {
      const displayField = relSchema.name
        ? "name"
        : relSchema.code
          ? "code"
          : "id";
      const records = await RelatedModel.findAll({
        domain: searchDomain,
        select: ["id", displayField],
        limit,
      });

      if ((records as any[]).length === 0) return null;

      return {
        field,
        fieldLabel: label,
        relation: table,
        records: (records as any[]).map((r) => ({
          id: r.id,
          displayName: r[displayField] || r.id,
        })),
      } as CrossModelResult;
    } catch {
      return null;
    }
  });

  const settled = await Promise.all(promises);
  for (const r of settled) {
    if (r) results.push(r);
  }

  return results;
}

// ── Main Handler ─────────────────────────────────────────────────

/**
 * POST /api/v1/:model/search
 *
 * Unified server-side search endpoint.
 * Accepts FilterGroup, text search, cross-model search, and raw domains.
 * Combines everything server-side and returns paginated results.
 */
export async function handleSearch(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions,
): Promise<SearchResponse> {
  const body: SearchRequest = req.body || {};
  const {
    search,
    filters,
    domain,
    crossModel = false,
    page = 1,
    limit: requestLimit,
    sort,
    quickDomain,
    autoFilters,
  } = body;

  const defaultLimit = options.defaultLimit || 20;
  const limit = Math.min(requestLimit || defaultLimit, 100);
  const queryOptions: Record<string, any> = {};

  // Pagination
  if (options.enablePagination) {
    queryOptions.limit = limit;
    queryOptions.offset = (page - 1) * limit;
  }

  // Sorting
  if (sort) {
    const sortFields = sort.split(",");
    queryOptions.orderBy = sortFields.map((field: string) => {
      const isDesc = field.startsWith("-");
      const fieldName = isDesc ? field.slice(1) : field;
      // Convert camelCase to snake_case for database column names
      const columnName = fieldName.replace(
        /[A-Z]/g,
        (m) => `_${m.toLowerCase()}`,
      );
      return { field: columnName, direction: isDesc ? "DESC" : "ASC" };
    });
  }

  // Build combined domain from all filter sources
  const textSearchDomain = search
    ? buildTextSearchDomain(modelClass, search.trim())
    : null;
  const advancedDomain = filters ? filterGroupToDomain(filters) : null;
  const autoFilterDomainParts = autoFilters
    ? autoFiltersToDomain(autoFilters)
    : [];

  const combined = combineDomains(
    quickDomain,
    domain,
    advancedDomain,
    ...(autoFilterDomainParts.length > 0
      ? [{ AND: autoFilterDomainParts } as DomainExpression]
      : []),
    textSearchDomain,
  );

  if (combined) {
    queryOptions.domain = combined;
  }

  // Execute main query and count in parallel to halve latency
  const countNeeded = !!options.enablePagination;
  const [records, totalFromCount] = await Promise.all([
    modelClass.findAll(queryOptions),
    countNeeded
      ? modelClass.count(queryOptions.where || {}, queryOptions.domain)
      : Promise.resolve(0),
  ]);
  const data = await expandForeignKeys(modelClass, records as any[]);

  const total = countNeeded ? totalFromCount : data.length;

  const response: SearchResponse = {
    success: true,
    data,
    meta: {
      total,
      page,
      limit,
      pages: options.enablePagination ? Math.ceil(total / limit) : 1,
    },
  };

  // Cross-model search (only if requested and there's a text query)
  if (crossModel && search && search.trim().length >= 2) {
    response.crossModelResults = await searchRelatedModels(
      modelClass,
      search.trim(),
    );
  }

  return response;
}
