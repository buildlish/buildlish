package buildlish

import (
	"encoding/json"
	"net/http"
	"os"
)

// InternalAuthMiddleware reads X-* headers from the gateway proxy and sets
// TenantInfo in the request context. Mirrors sdks/python/buildlish/api/middleware.py.
func InternalAuthMiddleware(secret string, next http.Handler) http.Handler {
	if secret == "" {
		secret = os.Getenv("INTERNAL_SECRET")
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Skip health/manifest
		if r.URL.Path == "/health" || r.URL.Path == "/manifest" {
			next.ServeHTTP(w, r)
			return
		}

		// Verify shared secret
		if secret != "" {
			if r.Header.Get("X-Internal-Secret") != secret {
				writeJSON(w, http.StatusForbidden, map[string]any{
					"success": false,
					"error":   "Invalid internal secret",
					"code":    "FORBIDDEN",
				})
				return
			}
		}

		// Build TenantInfo from headers
		tenantID := firstNonEmpty(r.Header.Get("X-Tenant-Id"), os.Getenv("DEFAULT_TENANT_ID"), "00000000-0000-0000-0000-000000000000")

		var perms, groups []string
		if h := r.Header.Get("X-Permissions"); h != "" {
			if err := json.Unmarshal([]byte(h), &perms); err != nil {
				perms = nil
			}
		}
		if h := r.Header.Get("X-Groups"); h != "" {
			if err := json.Unmarshal([]byte(h), &groups); err != nil {
				groups = nil
			}
		}

		info := &TenantInfo{
			TenantID:     tenantID,
			UserID:       r.Header.Get("X-User-Id"),
			Permissions:  perms,
			Groups:       groups,
			Locale:       firstNonEmpty(r.Header.Get("X-Locale"), "en_US"),
			CompanyID:    r.Header.Get("X-Company-Id"),
			DepartmentID: r.Header.Get("X-Department-Id"),
			BranchID:     r.Header.Get("X-Branch-Id"),
		}

		// Distributed tracing — propagate X-Request-Id
		traceID := r.Header.Get("X-Request-Id")
		spanID := r.Header.Get("X-Span-Id")
		if traceID != "" {
			w.Header().Set("X-Request-Id", traceID)
		}
		if spanID != "" {
			w.Header().Set("X-Span-Id", spanID)
		}

		ctx := WithTenant(r.Context(), info)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}
