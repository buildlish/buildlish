package buildlish

import "context"

// TenantInfo holds per-request auth context forwarded by the gateway.
type TenantInfo struct {
	TenantID     string   `json:"tenantId"`
	UserID       string   `json:"userId"`
	Permissions  []string `json:"permissions"`
	Groups       []string `json:"groups"`
	Locale       string   `json:"locale"`
	CompanyID    string   `json:"companyId"`
	DepartmentID string   `json:"departmentId"`
	BranchID     string   `json:"branchId"`
}

type tenantCtxKey struct{}

// WithTenant attaches TenantInfo to the request context.
func WithTenant(ctx context.Context, t *TenantInfo) context.Context {
	return context.WithValue(ctx, tenantCtxKey{}, t)
}

// GetTenant retrieves TenantInfo from context.
func GetTenant(ctx context.Context) *TenantInfo {
	if t, ok := ctx.Value(tenantCtxKey{}).(*TenantInfo); ok {
		return t
	}
	return &TenantInfo{TenantID: "00000000-0000-0000-0000-000000000000", Locale: "en_US"}
}
