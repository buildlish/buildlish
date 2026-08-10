import { Request } from "express";
import type { BaseModel } from "../../model/BaseModel";
import type { ApiOptions, PaginatedResponse, CursorResponse } from "../types";
import { DomainEngine } from "../../domain";
import type { Domain } from "../../domain/types";
import { ModelRegistry } from "../../model/registry";

/**
 * Parse a domain from the ?domain= query parameter.
 * Supports full domain expressions: tuples, AND/OR/NOT, all operators.
 */
function parseDomainParam(domainStr: string): Domain | null {
  try {
    const parsed = JSON.parse(domainStr);
    if (DomainEngine.isEmpty(parsed)) return null;
    return parsed as Domain;
  } catch {
    return null;
  }
}

export async function handleList(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions,
): Promise<PaginatedResponse | CursorResponse> {
  const queryOptions: Record<string, any> = {};
  const useCursor = !!(req.query.cursor_after || req.query.cursor_before);
  const defaultLimit = options.defaultLimit || 20;

  if (useCursor) {
    const limit = parseInt(req.query.limit as string) || defaultLimit;
    queryOptions.cursor = {
      after: (req.query.cursor_after as string) || undefined,
      before: (req.query.cursor_before as string) || undefined,
      field: (req.query.cursor_field as string) || "id",
    };
    queryOptions.limit = limit + 1; // fetch one extra to detect hasMore
  } else if (options.enablePagination) {
    const page = parseInt(req.query.page as string) || 1;
    // `?limit=0` (or any non-positive number) means "no cap" — used by
    // surfaces like the menu sidebar that need the full set in a single
    // round trip. Anything positive paginates as usual.
    const rawLimit = parseInt(req.query.limit as string)
    if (req.query.limit !== undefined && rawLimit <= 0) {
      // unbounded — don't set limit/offset
    } else {
      const limit = rawLimit || defaultLimit;
      queryOptions.limit = limit;
      queryOptions.offset = (page - 1) * limit;
    }
  }

  // Sorting — accept ?sort=, ?orderBy=, or ?order= (aliases).
  // Field syntax: "-field" (DESC), "field" (ASC), or Postgres-style "field asc"/"field desc".
  const sortParam = (req.query.sort || req.query.orderBy || req.query.order) as
    | string
    | undefined;
  if (options.enableSorting && sortParam) {
    const sortFields = sortParam.split(",");
    queryOptions.orderBy = sortFields
      .map((raw: string) => raw.trim())
      .filter(Boolean)
      .map((field: string) => {
        if (field.startsWith("-")) {
          return { field: field.slice(1), direction: "DESC" as const };
        }
        const [name, dir] = field.split(/\s+/);
        if (name && dir && /^(asc|desc)$/i.test(dir)) {
          return {
            field: name,
            direction: dir.toUpperCase() as "ASC" | "DESC",
          };
        }
        return { field, direction: "ASC" as const };
      });
  }

  // Filtering
  if (options.enableFiltering) {
    const reserved = [
      "page",
      "limit",
      "sort",
      "orderBy",
      "order",
      "fields",
      "cursor_after",
      "cursor_before",
      "cursor_field",
      "domain",
      "search",
      "count",
    ];
    const where: Record<string, any> = {};

    // Parse domain filter: full expression support
    // ?domain=[["status","=","active"]]
    // ?domain={"OR":[["a","=",1],["b","=",2]]}
    if (req.query.domain) {
      const domain = parseDomainParam(req.query.domain as string);
      if (domain) {
        queryOptions.domain = domain;
      }
    }

    // Server-side text search: auto-discover searchable fields from model schema
    // Builds ILIKE domain across all text-type fields
    if (req.query.search && typeof req.query.search === "string") {
      const term = req.query.search.trim();
      if (term) {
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

        if (searchFields.length > 0) {
          const searchDomain: Domain = {
            OR: searchFields.map(
              (f: string) => [f, "ilike", `%${term}%`] as any,
            ),
          };
          queryOptions.domain = queryOptions.domain
            ? ({ AND: [queryOptions.domain, searchDomain] } as Domain)
            : searchDomain;
        }
      }
    }

    // Simple key=value filters from remaining query params (backward compat)
    for (const [key, value] of Object.entries(req.query)) {
      if (!reserved.includes(key)) {
        where[key] = value;
      }
    }

    if (Object.keys(where).length > 0) {
      queryOptions.where = where;
    }
  }

  // Field selection
  if (req.query.fields) {
    queryOptions.select = (req.query.fields as string).split(",");
  }

  // Run findAll and count in parallel to halve latency
  const countNeeded = !useCursor && options.enablePagination;
  const [records, totalFromCount] = await Promise.all([
    modelClass.findAll(queryOptions),
    countNeeded
      ? modelClass.count(queryOptions.where || {}, queryOptions.domain)
      : Promise.resolve(0),
  ]);

  // Expand FK fields: replace raw UUIDs with { id, name } for many2one references
  const data = await expandForeignKeys(modelClass, records as any[]);

  if (useCursor) {
    const limit = Math.min(
      parseInt(req.query.limit as string) || defaultLimit,
      100,
    );
    const hasMore = data.length > limit;
    const sliced = hasMore ? data.slice(0, limit) : data;

    return {
      success: true,
      data: sliced,
      meta: {
        hasMore,
        nextCursor:
          hasMore && sliced.length > 0
            ? (sliced[sliced.length - 1] as any).id
            : null,
        prevCursor: sliced.length > 0 ? (sliced[0] as any).id : null,
        limit,
      },
    };
  }

  const total = countNeeded ? totalFromCount : data.length;
  const limit = parseInt(req.query.limit as string) || defaultLimit;

  return {
    success: true,
    data,
    meta: {
      total,
      page: parseInt(req.query.page as string) || 1,
      limit,
      pages: options.enablePagination ? Math.ceil(total / limit) : 1,
    },
  };
}

/**
 * Expand FK fields: for schema fields with `reference`, batch-fetch
 * the related record's `name` (or `code`) and replace the UUID with { id, name }.
 */
export async function expandForeignKeys(
  modelClass: typeof BaseModel,
  records: any[],
): Promise<any[]> {
  if (records.length === 0) return records;

  const schema = (modelClass as any).schema || {};
  const allModels = ModelRegistry.getAllModels();

  // Find FK fields that have a reference to another table
  const fkFields: Array<{ field: string; table: string }> = [];
  for (const [field, def] of Object.entries(schema) as [string, any][]) {
    if (def.reference?.table && field !== "id") {
      fkFields.push({ field, table: def.reference.table });
    }
  }

  if (fkFields.length === 0) return records;

  // For each FK field, collect unique IDs and batch-fetch display names — in parallel
  const fkTasks = fkFields.map(async ({ field, table }) => {
    const ids = new Set<string>();
    for (const row of records) {
      const val = row[field];
      if (val && typeof val === "string" && val.length > 8) ids.add(val);
    }
    if (ids.size === 0) return;

    const RelatedModel = allModels.get(table);
    if (!RelatedModel) return;

    // Determine display field(s): try common naming conventions
    const relSchema = (RelatedModel as any).schema || {};
    const displayCandidates = [
      "name",
      "displayName",
      "title",
      "code",
      "label",
      "email",
      "username",
    ];
    const displayField = displayCandidates.find((f) => relSchema[f]);
    // For models with firstName/lastName (e.g. users), fetch both
    const hasFirstLast = relSchema.firstName && relSchema.lastName;
    if (!displayField && !hasFirstLast) return;

    const selectFields = hasFirstLast
      ? ["id", "firstName", "lastName", ...(displayField ? [displayField] : [])]
      : ["id", displayField!];

    try {
      const related = await RelatedModel.findAll({
        where: { id: Array.from(ids) },
        select: selectFields,
        limit: ids.size,
      });

      const nameMap = new Map<string, string>();
      for (const r of related as any[]) {
        if (hasFirstLast) {
          const built = [r.firstName, r.lastName].filter(Boolean).join(" ");
          nameMap.set(r.id, (displayField && r[displayField]) || built || r.id);
        } else {
          nameMap.set(r.id, r[displayField!]);
        }
      }

      // Replace UUID with { id, name } so frontend can display the name
      for (const row of records) {
        const val = row[field];
        if (val && nameMap.has(val)) {
          row[field] = { id: val, name: nameMap.get(val) };
        }
      }
    } catch {
      // Silently skip — don't break the list if a relation can't be resolved
    }
  });

  await Promise.all(fkTasks);

  return records;
}
