package buildlish

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

// Manifest describes a Buildlish microservice — same shape as ServiceManifest in TS.
type Manifest struct {
	Code         string         `json:"code"`
	Name         string         `json:"name"`
	Version      string         `json:"version"`
	Language     string         `json:"language"`
	BaseURL      string         `json:"baseUrl"`
	Port         int            `json:"port"`
	Models       []string       `json:"models"`
	Views        []ViewDef      `json:"views,omitempty"`
	Menus        []any          `json:"menus,omitempty"`
	App          map[string]any `json:"app,omitempty"`
	Dependencies []string       `json:"dependencies,omitempty"`
	// Optional dedicated database URL for this module's tables.
	// When set, the gateway routes queries for these models to a separate pool.
	DatabaseURL  string         `json:"databaseUrl,omitempty"`
	// Database mode: "shared" (default) | "dedicated" | "replica"
	DatabaseMode string         `json:"databaseMode,omitempty"`
}

// ServiceConfig holds configuration for CreateService.
type ServiceConfig struct {
	Manifest       Manifest
	Models         []Model
	Views          []ViewDef // optional — auto-generated from models if nil
	GatewayURL     string    // default: GATEWAY_URL env or http://localhost:3000
	InternalSecret string    // default: INTERNAL_SECRET env
}

// CreateService builds an http.ServeMux with health, manifest, and CRUD routes,
// registers models, creates tables, and registers with the gateway.
//
// Usage:
//
//	buildlish.CreateService(buildlish.ServiceConfig{
//	    Manifest: manifest,
//	    Models:   []buildlish.Model{&Vehicle{}, &VehicleLog{}},
//	})
func CreateService(cfg ServiceConfig) {
	ctx := context.Background()
	m := cfg.Manifest

	if m.Language == "" {
		m.Language = "go"
	}
	if m.Version == "" {
		m.Version = "1.0.0"
	}
	if m.Port == 0 {
		m.Port = 8001
	}
	if m.BaseURL == "" {
		m.BaseURL = fmt.Sprintf("http://localhost:%d", m.Port)
	}

	gatewayURL := firstNonEmpty(cfg.GatewayURL, os.Getenv("GATEWAY_URL"), "http://localhost:3000")
	secret := firstNonEmpty(cfg.InternalSecret, os.Getenv("INTERNAL_SECRET"))

	log.Printf("Starting service: %s (%s)", m.Code, m.Language)

	// 1. Connect to DB (use dedicated URL from manifest/env)
	dbURL := firstNonEmpty(m.DatabaseURL, os.Getenv("DATABASE_URL"))
	if err := ConnectDB(ctx, dbURL); err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	log.Println("Database connected")

	// If this service uses a dedicated DB, include the URL in the manifest
	// so the gateway can create a connection pool for FDW/federation.
	if m.DatabaseMode == "dedicated" || m.DatabaseMode == "replica" {
		m.DatabaseURL = dbURL
	}

	// 2. Register models + create tables
	var tableNames []string
	for _, model := range cfg.Models {
		RegisterModel(model)
		tableNames = append(tableNames, model.TableName())
		if err := CreateTable(ctx, model); err != nil {
			log.Printf("  Table creation issue for %s: %v", model.TableName(), err)
		} else {
			log.Printf("  Table ready: %s", model.TableName())
		}
	}
	m.Models = tableNames

	// 3. Auto-generate views if not provided
	if cfg.Views != nil {
		m.Views = cfg.Views
	} else if m.Views == nil {
		m.Views = AutoGenerateViews(cfg.Models)
	}

	// 4. Build HTTP server
	mux := http.NewServeMux()

	// Deep health check — verifies DB connectivity
	startTime := time.Now()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		checks := map[string]string{}
		healthy := true

		// Database ping
		if DB != nil {
			if err := DB.Ping(r.Context()); err != nil {
				checks["database"] = "error"
				healthy = false
			} else {
				checks["database"] = "ok"
			}
		} else {
			checks["database"] = "not_configured"
			healthy = false
		}

		status := 200
		statusStr := "ok"
		if !healthy {
			status = 503
			statusStr = "degraded"
		}
		writeJSON(w, status, map[string]any{
			"status":    statusStr,
			"service":   m.Code,
			"uptime":    int(time.Since(startTime).Seconds()),
			"checks":    checks,
		})
	})
	manifestJSON, _ := json.Marshal(m)
	mux.HandleFunc("GET /manifest", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(manifestJSON)
	})

	// CRUD routes (behind internal auth + body size limit)
	apiMux := http.NewServeMux()
	MountModelRoutes(apiMux, "/api/v1")
	mux.Handle("/api/", InternalAuthMiddleware(secret, apiMux))

	// Wrap handler with max body size (2MB) to prevent memory exhaustion
	const maxBodySize = 2 * 1024 * 1024 // 2MB
	rootHandler := http.MaxBytesHandler(mux, int64(maxBodySize))

	addr := fmt.Sprintf(":%d", m.Port)
	server := &http.Server{
		Addr:              addr,
		Handler:           rootHandler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
		MaxHeaderBytes:    1 << 20, // 1MB headers max
	}

	// 5. Start listening
	go func() {
		log.Printf("Service \"%s\" listening on port %d", m.Code, m.Port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("HTTP server error: %v", err)
		}
	}()

	// 6. Register with gateway (with retry, max 30 attempts)
	go func() {
		maxRetries := 30
		for i := 0; i < maxRetries; i++ {
			if registerWithGateway(m, gatewayURL, secret) {
				return
			}
			log.Printf("Will retry gateway registration in 10s (attempt %d/%d)...", i+1, maxRetries)
			time.Sleep(10 * time.Second)
		}
		log.Printf("WARNING: Failed to register with gateway after %d attempts", maxRetries)
	}()

	// 7. Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Printf("Shutting down service \"%s\"...", m.Code)
	deregisterFromGateway(m.Code, gatewayURL, secret)
	shutdownCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	server.Shutdown(shutdownCtx)
	CloseDB()
}

func registerWithGateway(m Manifest, gatewayURL, secret string) bool {
	body, err := json.Marshal(m)
	if err != nil {
		log.Printf("Failed to marshal manifest: %v", err)
		return false
	}

	req, err := http.NewRequest("POST", gatewayURL+"/internal/services/register", bytes.NewReader(body))
	if err != nil {
		log.Printf("Failed to create registration request: %v", err)
		return false
	}
	req.Header.Set("Content-Type", "application/json")
	if secret != "" {
		req.Header.Set("X-Internal-Secret", secret)
	}

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Could not register with gateway (%s): %v", gatewayURL, err)
		return false
	}
	defer resp.Body.Close()

	if resp.StatusCode < 300 {
		log.Printf("Registered with gateway at %s", gatewayURL)
		return true
	}
	log.Printf("Gateway registration returned %d", resp.StatusCode)
	return false
}

func deregisterFromGateway(code, gatewayURL, secret string) {
	req, _ := http.NewRequest("DELETE", gatewayURL+"/internal/services/"+code, nil)
	if secret != "" {
		req.Header.Set("X-Internal-Secret", secret)
	}
	client := &http.Client{Timeout: 5 * time.Second}
	client.Do(req) //nolint:errcheck
}
