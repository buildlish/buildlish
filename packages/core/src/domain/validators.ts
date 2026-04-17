/**
 * Domain validation — validates domain expressions against model schemas.
 */

import type {
  Domain,
  DomainExpression,
  DomainLeaf,
  ValidationResult,
  ValidationError,
} from "./types";
import { isDomainLeaf, isDomainAND, isDomainOR, isDomainNOT } from "./types";

const VALID_OPERATORS = new Set([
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

/**
 * Validate a domain expression against a model's schema.
 *
 * @param domain - The domain to validate
 * @param schema - The model schema to validate against
 * @param schemaResolver - Optional function to resolve related model schemas (for dot notation)
 */
export function validateDomain(
  domain: Domain,
  schema: Record<string, any>,
  schemaResolver?: (
    tableName: string,
  ) => { schema: Record<string, any> } | undefined,
): ValidationResult {
  const errors: ValidationError[] = [];

  if (!domain) return { valid: true, errors: [] };
  if (Array.isArray(domain) && domain.length === 0)
    return { valid: true, errors: [] };

  const normalized = Array.isArray(domain)
    ? isDomainLeaf(domain as any)
      ? (domain as unknown as DomainExpression)
      : { AND: domain as DomainExpression[] }
    : (domain as DomainExpression);

  validateExpr(normalized, schema, schemaResolver, errors, "");

  return { valid: errors.length === 0, errors };
}

function validateExpr(
  expr: DomainExpression,
  schema: Record<string, any>,
  resolver:
    | ((t: string) => { schema: Record<string, any> } | undefined)
    | undefined,
  errors: ValidationError[],
  path: string,
): void {
  if (isDomainLeaf(expr)) {
    validateLeaf(expr, schema, resolver, errors, path);
  } else if (isDomainAND(expr)) {
    expr.AND.forEach((e, i) =>
      validateExpr(e, schema, resolver, errors, `${path}AND[${i}].`),
    );
  } else if (isDomainOR(expr)) {
    expr.OR.forEach((e, i) =>
      validateExpr(e, schema, resolver, errors, `${path}OR[${i}].`),
    );
  } else if (isDomainNOT(expr)) {
    validateExpr(expr.NOT, schema, resolver, errors, `${path}NOT.`);
  } else {
    errors.push({ path, message: "Invalid domain expression node" });
  }
}

function validateLeaf(
  leaf: DomainLeaf,
  schema: Record<string, any>,
  resolver:
    | ((t: string) => { schema: Record<string, any> } | undefined)
    | undefined,
  errors: ValidationError[],
  path: string,
): void {
  const [fieldPath, operator, value] = leaf;

  // Validate operator
  if (!VALID_OPERATORS.has(operator)) {
    errors.push({ path, message: `Invalid operator: '${operator}'` });
  }

  // Validate field exists
  if (!fieldPath.includes(".")) {
    // Simple field — check in schema (skip system fields like id, tenant_id, etc.)
    const systemFields = new Set([
      "id",
      "tenant_id",
      "created_at",
      "updated_at",
      "created_by",
      "updated_by",
      "deleted_at",
    ]);
    if (!schema[fieldPath] && !systemFields.has(fieldPath)) {
      errors.push({
        path,
        message: `Field '${fieldPath}' not found in schema`,
      });
    }
  } else if (resolver) {
    // Dot notation — walk through relations
    const parts = fieldPath.split(".");
    let currentSchema = schema;

    for (let i = 0; i < parts.length - 1; i++) {
      const field = parts[i];
      if (!field || !currentSchema[field]) {
        errors.push({ path, message: `Field '${field}' not found in schema` });
        return;
      }
      const ref = currentSchema[field]?.reference;
      if (!ref) {
        errors.push({
          path,
          message: `Field '${field}' is not a relation — cannot use dot notation`,
        });
        return;
      }
      const related = resolver(ref.table);
      if (!related) {
        errors.push({
          path,
          message: `Related model '${ref.table}' not found`,
        });
        return;
      }
      currentSchema = related.schema;
    }
  }

  // Validate value shape for specific operators
  if (operator === "in" || operator === "not in") {
    if (!Array.isArray(value)) {
      errors.push({ path, message: `'${operator}' requires an array value` });
    }
  }
  if (operator === "between" || operator === "not between") {
    if (!Array.isArray(value) || value.length < 2) {
      errors.push({
        path,
        message: `'${operator}' requires a [low, high] array value`,
      });
    }
  }
}
