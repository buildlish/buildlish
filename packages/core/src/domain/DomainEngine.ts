/**
 * Buildlish Domain Engine — Unified domain expression compiler & evaluator.
 *
 * Compiles domain expressions to SQL (server) and evaluates them against JS objects (client).
 * Integrated at the model level — fields carry their own domains, the engine resolves them.
 */

import type {
  Domain,
  DomainExpression,
  DomainLeaf,
  DomainAND,
  DomainOR,
  DomainNOT,
  DomainContext,
  DomainSQLResult,
} from "./types";
import { isDomainLeaf, isDomainAND, isDomainOR, isDomainNOT } from "./types";
import { resolveVariable, resolveRecordInterpolation } from "./variables";

// ===== SQL Compiler State =====

interface SQLState {
  params: any[];
  joins: Map<string, { sql: string; alias: string }>;
  paramOffset: number;
  tableName: string;
  context: DomainContext;
  joinCounter: number;
  /** Optional: resolve field references to related tables via schema walking */
  schemaResolver?: (
    tableName: string,
  ) => { schema: Record<string, any> } | undefined;
}

// ===== Valid SQL operators =====

const SQL_OPERATORS: Set<string> = new Set([
  "=",
  "!=",
  ">",
  "<",
  ">=",
  "<=",
  "in",
  "not in",
  "like",
  "ilike",
  "not like",
  "not ilike",
  "is null",
  "is not null",
  "between",
  "not between",
  "child_of",
  "parent_of",
]);

export class DomainEngine {
  // =============================================
  // SERVER-SIDE: Domain → SQL
  // =============================================

  /**
   * Compile a domain expression into a parameterized SQL WHERE clause.
   *
   * @param domain - The domain expression
   * @param tableName - Primary table being queried
   * @param context - Variables ($user_id, $today, etc.)
   * @param paramOffset - Starting $N offset (for composing with existing params)
   * @param schemaResolver - Optional function to resolve model schemas for dot-notation JOINs
   */
  static toSQL(
    domain: Domain,
    tableName: string,
    context: DomainContext = {},
    paramOffset: number = 0,
    schemaResolver?: (
      tableName: string,
    ) => { schema: Record<string, any> } | undefined,
  ): DomainSQLResult {
    if (this.isEmpty(domain)) {
      return { where: "1=1", params: [], joins: [], paramOffset };
    }

    const state: SQLState = {
      params: [],
      joins: new Map(),
      paramOffset,
      tableName,
      context,
      joinCounter: 0,
      schemaResolver,
    };

    const normalized = this.normalize(domain);
    const where = this.compileExpr(normalized, state);

    return {
      where: where || "1=1",
      params: state.params,
      joins: Array.from(state.joins.values()).map((j) => j.sql),
      paramOffset: state.paramOffset,
    };
  }

  // ===== SQL Compilation (recursive) =====

  private static compileExpr(expr: DomainExpression, state: SQLState): string {
    if (isDomainLeaf(expr)) return this.compileLeaf(expr, state);

    if (isDomainAND(expr)) {
      const parts = (expr as DomainAND).AND.map((e) =>
        this.compileExpr(e, state),
      ).filter(Boolean);
      if (parts.length === 0) return "1=1";
      if (parts.length === 1) return parts[0] || "1=1";
      return `(${parts.join(" AND ")})`;
    }

    if (isDomainOR(expr)) {
      const parts = (expr as DomainOR).OR.map((e) =>
        this.compileExpr(e, state),
      ).filter(Boolean);
      if (parts.length === 0) return "1=1";
      if (parts.length === 1) return parts[0] || "1=1";
      return `(${parts.join(" OR ")})`;
    }

    if (isDomainNOT(expr)) {
      const inner = this.compileExpr((expr as DomainNOT).NOT, state);
      return `NOT (${inner})`;
    }

    return "1=1";
  }

  private static compileLeaf(leaf: DomainLeaf, state: SQLState): string {
    const [fieldPath, operator, rawValue] = leaf;

    if (!SQL_OPERATORS.has(operator)) {
      throw new Error(`Invalid domain operator: '${operator}'`);
    }

    // Resolve the SQL column reference (handles dot notation → JOINs)
    const column = this.resolveColumn(fieldPath, state);

    // Resolve context variables and record interpolation
    let value = this.resolveValueForSQL(rawValue, state.context);

    switch (operator) {
      case "=":
        if (value === null) return `${column} IS NULL`;
        state.paramOffset++;
        state.params.push(value);
        return `${column} = $${state.paramOffset}`;

      case "!=":
        if (value === null) return `${column} IS NOT NULL`;
        state.paramOffset++;
        state.params.push(value);
        return `${column} != $${state.paramOffset}`;

      case ">":
      case "<":
      case ">=":
      case "<=":
        state.paramOffset++;
        state.params.push(value);
        return `${column} ${operator} $${state.paramOffset}`;

      case "in":
        if (!Array.isArray(value) || value.length === 0) return "1=0";
        const inPlaceholders = value.map(() => {
          state.paramOffset++;
          return `$${state.paramOffset}`;
        });
        state.params.push(...value);
        return `${column} IN (${inPlaceholders.join(", ")})`;

      case "not in":
        if (!Array.isArray(value) || value.length === 0) return "1=1";
        const ninPlaceholders = value.map(() => {
          state.paramOffset++;
          return `$${state.paramOffset}`;
        });
        state.params.push(...value);
        return `${column} NOT IN (${ninPlaceholders.join(", ")})`;

      case "like":
      case "ilike":
      case "not like":
      case "not ilike":
        state.paramOffset++;
        state.params.push(value);
        return `${column} ${operator.toUpperCase()} $${state.paramOffset}`;

      case "is null":
        return `${column} IS NULL`;

      case "is not null":
        return `${column} IS NOT NULL`;

      case "between": {
        if (!Array.isArray(value) || value.length < 2) {
          throw new Error(
            `'between' operator requires a [low, high] array value`,
          );
        }
        const low = this.resolveValueForSQL(value[0], state.context);
        const high = this.resolveValueForSQL(value[1], state.context);
        state.paramOffset++;
        state.params.push(low);
        const lowParam = `$${state.paramOffset}`;
        state.paramOffset++;
        state.params.push(high);
        const highParam = `$${state.paramOffset}`;
        return `${column} BETWEEN ${lowParam} AND ${highParam}`;
      }

      case "not between": {
        if (!Array.isArray(value) || value.length < 2) {
          throw new Error(
            `'not between' operator requires a [low, high] array value`,
          );
        }
        const low = this.resolveValueForSQL(value[0], state.context);
        const high = this.resolveValueForSQL(value[1], state.context);
        state.paramOffset++;
        state.params.push(low);
        const lowP = `$${state.paramOffset}`;
        state.paramOffset++;
        state.params.push(high);
        const highP = `$${state.paramOffset}`;
        return `${column} NOT BETWEEN ${lowP} AND ${highP}`;
      }

      case "child_of":
        return this.compileHierarchy(
          column,
          fieldPath,
          "child_of",
          value,
          state,
        );

      case "parent_of":
        return this.compileHierarchy(
          column,
          fieldPath,
          "parent_of",
          value,
          state,
        );

      default:
        return "1=1";
    }
  }

  /**
   * Resolve a field path to a qualified SQL column.
   * Simple fields: "status" → "tableName"."status"
   * Dot notation: "customerId.country.code" → generates LEFT JOINs and returns alias."code"
   */
  private static resolveColumn(fieldPath: string, state: SQLState): string {
    // PostgreSQL lowercases unquoted identifiers during CREATE TABLE,
    // so camelCase schema fields (e.g. leadId) become lowercase columns (leadid).
    // We must lowercase field names in SQL to match.
    if (!fieldPath.includes(".")) {
      // Simple field — qualify with primary table
      return `"${state.tableName}"."${fieldPath.toLowerCase()}"`;
    }

    // Dot notation — walk through relations, generating JOINs
    if (!state.schemaResolver) {
      const parts = fieldPath.split(".");
      const lastPart = parts[parts.length - 1];
      return `"${lastPart?.toLowerCase() || fieldPath}"`;
    }

    const parts = fieldPath.split(".");
    let currentTable = state.tableName;
    let currentAlias = state.tableName;

    for (let i = 0; i < parts.length - 1; i++) {
      const fieldName = parts[i];
      if (!fieldName) continue;
      const joinPath = parts.slice(0, i + 1).join(".");

      // Check if we already have this JOIN
      if (state.joins.has(joinPath)) {
        const existing = state.joins.get(joinPath)!;
        currentAlias = existing.alias;
        // Resolve the target table for next iteration
        const model = state.schemaResolver(currentTable);
        if (model?.schema[fieldName]?.reference) {
          const fieldDef = model.schema[fieldName];
          currentTable = fieldDef?.reference?.table || currentTable;
        }
        continue;
      }

      const model = state.schemaResolver(currentTable);
      if (!model) {
        throw new Error(`Model not found for table: '${currentTable}'`);
      }

      const fieldDef = model.schema[fieldName];
      if (!fieldDef?.reference) {
        throw new Error(
          `Field '${fieldName}' on '${currentTable}' is not a relation — cannot use dot notation`,
        );
      }

      const targetTable = fieldDef.reference.table;
      const targetField = fieldDef.reference.field || "id";
      const alias = `_dj${state.joinCounter++}`;

      state.joins.set(joinPath, {
        alias,
        sql: `LEFT JOIN "${targetTable}" AS "${alias}" ON "${currentAlias}"."${(fieldName || "").toLowerCase()}" = "${alias}"."${targetField.toLowerCase()}"`,
      });

      currentTable = targetTable;
      currentAlias = alias;
    }

    const finalField = parts[parts.length - 1] || "";
    return `"${currentAlias}"."${finalField.toLowerCase()}"`;
  }

  /**
   * Compile child_of / parent_of using recursive CTE.
   */
  private static compileHierarchy(
    _column: string,
    _fieldPath: string,
    operator: "child_of" | "parent_of",
    value: any,
    state: SQLState,
  ): string {
    // Determine the table and parent field
    const table = state.tableName;
    const parentField = this.findParentField(table, state.schemaResolver);

    if (!parentField) {
      throw new Error(
        `Model '${table}' has no self-referencing parent field for '${operator}' operator`,
      );
    }

    state.paramOffset++;
    state.params.push(value);
    const paramRef = `$${state.paramOffset}`;

    if (operator === "child_of") {
      return `"${table}"."id" IN (
        WITH RECURSIVE _tree AS (
          SELECT "id" FROM "${table}" WHERE "id" = ${paramRef}
          UNION ALL
          SELECT c."id" FROM "${table}" c
          JOIN _tree t ON c."${parentField}" = t."id"
        )
        SELECT "id" FROM _tree
      )`;
    } else {
      return `"${table}"."id" IN (
        WITH RECURSIVE _tree AS (
          SELECT "id", "${parentField}" FROM "${table}" WHERE "id" = ${paramRef}
          UNION ALL
          SELECT p."id", p."${parentField}" FROM "${table}" p
          JOIN _tree t ON t."${parentField}" = p."id"
        )
        SELECT "id" FROM _tree
      )`;
    }
  }

  /**
   * Find a self-referencing parent field (e.g., parent_id → same table).
   */
  private static findParentField(
    tableName: string,
    schemaResolver?: (t: string) => { schema: Record<string, any> } | undefined,
  ): string | null {
    if (!schemaResolver) return "parent_id"; // default convention
    const model = schemaResolver(tableName);
    if (!model) return null;

    for (const [field, def] of Object.entries(model.schema)) {
      if (def.reference?.table === tableName) return field;
    }

    // Convention fallback
    if ("parent_id" in model.schema) return "parent_id";
    return null;
  }

  private static resolveValueForSQL(value: any, context: DomainContext): any {
    if (typeof value === "string" && value.startsWith("$")) {
      return resolveVariable(value, context);
    }
    if (
      typeof value === "string" &&
      value.startsWith("{") &&
      value.endsWith("}") &&
      context.record
    ) {
      return resolveRecordInterpolation(value, context.record);
    }
    // Resolve array elements too (for 'in', 'between')
    if (Array.isArray(value)) {
      return value.map((v) => this.resolveValueForSQL(v, context));
    }
    return value;
  }

  // =============================================
  // CLIENT-SIDE: Domain → Boolean (JS evaluation)
  // =============================================

  /**
   * Evaluate a domain against a JS record. Works on both server and client.
   * Used for: action visibility, field domain filtering, smart button conditions.
   */
  static evaluate(
    domain: Domain,
    record: Record<string, any>,
    context: DomainContext = {},
  ): boolean {
    if (this.isEmpty(domain)) return true;
    const normalized = this.normalize(domain);
    return this.evalExpr(normalized, record, context);
  }

  private static evalExpr(
    expr: DomainExpression,
    record: Record<string, any>,
    ctx: DomainContext,
  ): boolean {
    if (isDomainLeaf(expr)) return this.evalLeaf(expr, record, ctx);

    if (isDomainAND(expr)) {
      return (expr as DomainAND).AND.every((e) =>
        this.evalExpr(e, record, ctx),
      );
    }

    if (isDomainOR(expr)) {
      return (expr as DomainOR).OR.some((e) => this.evalExpr(e, record, ctx));
    }

    if (isDomainNOT(expr)) {
      return !this.evalExpr((expr as DomainNOT).NOT, record, ctx);
    }

    return true;
  }

  private static evalLeaf(
    leaf: DomainLeaf,
    record: Record<string, any>,
    ctx: DomainContext,
  ): boolean {
    const [fieldPath, operator, rawValue] = leaf;

    const fieldValue = this.resolveFieldValue(fieldPath, record);
    let value = this.resolveValueForEval(rawValue, ctx, record);

    switch (operator) {
      case "=":
        // eslint-disable-next-line eqeqeq
        return fieldValue == value;
      case "!=":
        // eslint-disable-next-line eqeqeq
        return fieldValue != value;
      case ">":
        return fieldValue > value;
      case "<":
        return fieldValue < value;
      case ">=":
        return fieldValue >= value;
      case "<=":
        return fieldValue <= value;
      case "in":
        return Array.isArray(value) && value.includes(fieldValue);
      case "not in":
        return Array.isArray(value) && !value.includes(fieldValue);
      case "like":
        return (
          typeof fieldValue === "string" &&
          this.matchLike(fieldValue, String(value), false)
        );
      case "ilike":
        return (
          typeof fieldValue === "string" &&
          this.matchLike(fieldValue, String(value), true)
        );
      case "not like":
        return (
          typeof fieldValue !== "string" ||
          !this.matchLike(fieldValue, String(value), false)
        );
      case "not ilike":
        return (
          typeof fieldValue !== "string" ||
          !this.matchLike(fieldValue, String(value), true)
        );
      case "is null":
        return fieldValue == null;
      case "is not null":
        return fieldValue != null;
      case "between":
        return (
          Array.isArray(value) &&
          value.length >= 2 &&
          fieldValue >= value[0] &&
          fieldValue <= value[1]
        );
      case "not between":
        return (
          Array.isArray(value) &&
          value.length >= 2 &&
          (fieldValue < value[0] || fieldValue > value[1])
        );
      case "child_of":
      case "parent_of":
        // Hierarchy operators are server-only (require DB queries)
        return true;
      default:
        return true;
    }
  }

  /**
   * Resolve a dot-notation field path on a JS object.
   * 'customerId.name' on { customerId: { name: 'Acme' } } → 'Acme'
   */
  private static resolveFieldValue(
    path: string,
    record: Record<string, any>,
  ): any {
    if (!path.includes(".")) return record?.[path];
    return path.split(".").reduce((obj, key) => obj?.[key], record as any);
  }

  private static resolveValueForEval(
    value: any,
    ctx: DomainContext,
    record: Record<string, any>,
  ): any {
    if (typeof value === "string" && value.startsWith("$")) {
      return resolveVariable(value, ctx);
    }
    if (
      typeof value === "string" &&
      value.startsWith("{") &&
      value.endsWith("}")
    ) {
      return resolveRecordInterpolation(value, record);
    }
    if (Array.isArray(value)) {
      return value.map((v) => this.resolveValueForEval(v, ctx, record));
    }
    return value;
  }

  /**
   * SQL LIKE pattern matching in JS: % = any chars, _ = single char.
   */
  private static matchLike(
    str: string,
    pattern: string,
    caseInsensitive: boolean,
  ): boolean {
    const s = caseInsensitive ? str.toLowerCase() : str;
    const p = caseInsensitive ? pattern.toLowerCase() : pattern;
    // Convert SQL LIKE pattern to regex
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = escaped.replace(/%/g, ".*").replace(/_/g, ".");
    return new RegExp(`^${regex}$`).test(s);
  }

  // =============================================
  // UTILITIES
  // =============================================

  /**
   * Normalize any domain input to a single DomainExpression.
   * Flat arrays become implicit AND (backward compatible with existing tuple arrays).
   */
  static normalize(domain: Domain): DomainExpression {
    if (Array.isArray(domain)) {
      if (domain.length === 0) return { AND: [] };
      // Single leaf: [field, op, val]
      if (isDomainLeaf(domain as any)) return domain as unknown as DomainLeaf;
      // Array of expressions: implicit AND
      return { AND: domain as DomainExpression[] };
    }
    return domain as DomainExpression;
  }

  /** Combine domains with AND. */
  static AND(...domains: Domain[]): DomainExpression {
    return { AND: domains.map((d) => this.normalize(d)) };
  }

  /** Combine domains with OR. */
  static OR(...domains: Domain[]): DomainExpression {
    return { OR: domains.map((d) => this.normalize(d)) };
  }

  /** Negate a domain. */
  static NOT(domain: Domain): DomainExpression {
    return { NOT: this.normalize(domain) };
  }

  /**
   * Deep-walk a domain and replace {fieldName} tokens with record values.
   * Used for Smart Buttons and action context interpolation.
   */
  static interpolate(domain: Domain, record: Record<string, any>): Domain {
    if (Array.isArray(domain)) {
      if (isDomainLeaf(domain as any)) {
        return this.interpolateLeaf(domain as unknown as DomainLeaf, record);
      }
      return (domain as DomainExpression[]).map((expr) =>
        this.interpolateExpr(expr, record),
      );
    }
    return this.interpolateExpr(domain as DomainExpression, record) as Domain;
  }

  private static interpolateExpr(
    expr: DomainExpression,
    record: Record<string, any>,
  ): DomainExpression {
    if (isDomainLeaf(expr)) return this.interpolateLeaf(expr, record);
    if (isDomainAND(expr))
      return { AND: expr.AND.map((e) => this.interpolateExpr(e, record)) };
    if (isDomainOR(expr))
      return { OR: expr.OR.map((e) => this.interpolateExpr(e, record)) };
    if (isDomainNOT(expr))
      return { NOT: this.interpolateExpr(expr.NOT, record) };
    return expr;
  }

  private static interpolateLeaf(
    leaf: DomainLeaf,
    record: Record<string, any>,
  ): DomainLeaf {
    const [field, op, value] = leaf;
    const resolved = resolveRecordInterpolation(value, record);
    return [field, op, resolved];
  }

  /** Check if a domain is empty (matches all records). */
  static isEmpty(domain: Domain): boolean {
    if (!domain) return true;
    if (Array.isArray(domain) && domain.length === 0) return true;
    const normalized = this.normalize(domain);
    if (isDomainAND(normalized) && normalized.AND.length === 0) return true;
    return false;
  }
}
