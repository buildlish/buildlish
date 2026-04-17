/**
 * Domain variable resolution — context variables and date arithmetic.
 *
 * Built-in variables:
 *   $user_id, $company_id, $department_id, $branch_id, $tenant_id
 *   $today, $now, $today - 7d, $now + 1h
 *   $current_month_start, $current_month_end, $current_year_start, $current_year_end
 *   $true, $false
 */

import type { DomainContext } from "./types";

const DATE_EXPR_REGEX =
  /^\$(today|now|current_month_start|current_month_end|current_year_start|current_year_end)\s*([+-]\s*\d+\s*[dhms])?$/;

const UNIT_MS: Record<string, number> = {
  d: 86_400_000,
  h: 3_600_000,
  m: 60_000,
  s: 1_000,
};

function resolveDateBase(name: string, now: Date): Date {
  switch (name) {
    case "today": {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    case "now":
      return new Date(now);
    case "current_month_start":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "current_month_end":
      return new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      );
    case "current_year_start":
      return new Date(now.getFullYear(), 0, 1);
    case "current_year_end":
      return new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    default:
      return new Date(now);
  }
}

export function resolveVariable(variable: any, context: DomainContext): any {
  if (typeof variable !== "string" || !variable.startsWith("$"))
    return variable;

  // Simple context lookups
  switch (variable) {
    case "$user_id":
      return context.userId ?? null;
    case "$company_id":
      return context.companyId ?? null;
    case "$department_id":
      return context.departmentId ?? null;
    case "$branch_id":
      return context.branchId ?? null;
    case "$tenant_id":
      return context.tenantId ?? null;
    case "$true":
      return true;
    case "$false":
      return false;
  }

  // Date expressions
  const match = variable.match(DATE_EXPR_REGEX);
  if (match && match[1]) {
    const now = context.now || new Date();
    const base = resolveDateBase(match[1], now);
    if (match[2]) {
      const offsetStr = match[2].replace(/\s/g, "");
      const sign = offsetStr[0] === "-" ? -1 : 1;
      const numStr = offsetStr.slice(1, -1);
      const unit = offsetStr.slice(-1);
      const offset = parseInt(numStr, 10) * (UNIT_MS[unit] || 0) * sign;
      return new Date(base.getTime() + offset);
    }
    return base;
  }

  // Custom context variable (strip $)
  const key = variable.slice(1);
  return context[key] ?? variable;
}

export function resolveRecordInterpolation(
  value: any,
  record: Record<string, any>,
): any {
  if (typeof value !== "string") return value;
  if (value.startsWith("{") && value.endsWith("}")) {
    const fieldName = value.slice(1, -1);
    return record[fieldName] ?? null;
  }
  return value;
}
