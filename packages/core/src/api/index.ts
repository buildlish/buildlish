// New modular API system
export { ApiRouter } from "./ApiRouter";
export type {
  ApiOptions,
  PaginatedResponse,
  CursorResponse,
  PaginatedMeta,
  CursorMeta,
} from "./types";
export type { ApiResponse as ApiHandlerResponse } from "./types";
export { DEFAULT_API_OPTIONS } from "./types";

// Handlers
export { handleList } from "./handlers/list";
export { handleGetById } from "./handlers/get";
export { handleCreate } from "./handlers/create";
export { handleUpdate, handlePartialUpdate } from "./handlers/update";
export { handleDelete } from "./handlers/delete";
export { handleBulkOperation } from "./handlers/bulk";
export { handleCount } from "./handlers/count";
export { handleAction, handleListActions } from "./handlers/action";
export { handleSearch } from "./handlers/search";
export { handleOnchange } from "./handlers/onchange";

// API Middleware
export { apiAuthenticate } from "./middleware/apiAuth";
export type { AuthenticatedApiRequest } from "./middleware/apiAuth";
export { apiVersionHeader, apiVersionRewrite } from "./middleware/apiVersion";
export { apiErrorHandler, asyncHandler } from "./middleware/apiError";
export { requestContextMiddleware } from "./middleware/requestContext";
export {
  tenantResolverMiddleware,
  requireTenantMiddleware,
} from "./middleware/tenantResolver";
