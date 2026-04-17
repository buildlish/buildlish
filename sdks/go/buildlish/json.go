package buildlish

import (
	"encoding/json"
	"net/http"
)

// writeJSON is a small helper shared by handlers and middleware.
func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}
