package buildlish

import (
	"fmt"
	"log"
	"net/http"
)

// MountModelRoutes registers CRUD routes for every model in the registry.
// Uses Go 1.22+ ServeMux pattern matching.
func MountModelRoutes(mux *http.ServeMux, prefix string) {
	for tableName, m := range AllModels() {
		ep := fmt.Sprintf("%s/%s", prefix, tableName)

		mux.HandleFunc("GET "+ep, HandleList(m))
		mux.HandleFunc("GET "+ep+"/count", HandleCount(m))
		mux.HandleFunc("GET "+ep+"/{id}", HandleGet(m))
		mux.HandleFunc("POST "+ep, HandleCreate(m))
		mux.HandleFunc("PUT "+ep+"/{id}", HandleUpdate(m))
		mux.HandleFunc("PATCH "+ep+"/{id}", HandleUpdate(m))
		mux.HandleFunc("DELETE "+ep+"/{id}", HandleDelete(m))

		log.Printf("  Mounted API: %s -> %s", tableName, ep)
	}
}
