export { db } from "./connection";
export { TenantContext } from "./tenant";
export { AuditLog } from "./audit";
export { SoftDelete } from "./soft-delete";
export { DatabaseRouter } from "./DatabaseRouter";
export { DataFederation } from "./DataFederation";
export { tenantDb } from "./tenantDb";
export { TenantPoolManager } from "./TenantPoolManager";
export { TenantRegistry } from "./TenantRegistry";
export { TenantProvisioner } from "./TenantProvisioner";
export { TenantMigration } from "./TenantMigration";
export type { RelationSpec } from "./DataFederation";
// NOTE: `QueryOptions` lives on BaseModel; do NOT re-export it from here.
// The `database → model/BaseModel` link created a circular static
// dependency (BaseModel itself imports from `database/tenantDb`), and
// even as `export type` it confused esbuild's linker enough that the
// chained `export *` in core's root index.ts started reporting
// "module '@buildlish/core' does not provide an export named
// 'BaseModel'" at boot. Consumers should import QueryOptions from
// `@buildlish/core/model` instead.
