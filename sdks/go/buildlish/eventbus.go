package buildlish

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"
)

// BusEvent represents an event from the Buildlish Event Bus.
type BusEvent struct {
	ID        string         `json:"id"`
	Type      string         `json:"type"`
	Data      map[string]any `json:"data"`
	Source    string         `json:"source"`
	Timestamp string         `json:"timestamp"`
	TraceID   string         `json:"traceId,omitempty"`
}

// EventBusClient communicates with the gateway's event endpoints.
// For Go services that don't have a direct Redis dependency, events
// are published via the gateway's HTTP API. For direct Redis access,
// services can use the redis client directly.
type EventBusClient struct {
	gatewayURL string
	secret     string
	source     string
}

// NewEventBus creates an event bus client that publishes through the gateway.
func NewEventBus(source string) *EventBusClient {
	return &EventBusClient{
		gatewayURL: firstNonEmpty(os.Getenv("GATEWAY_URL"), "http://localhost:3000"),
		secret:     os.Getenv("INTERNAL_SECRET"),
		source:     source,
	}
}

// Emit publishes an event via the gateway.
func (eb *EventBusClient) Emit(eventType string, data map[string]any) error {
	payload, _ := json.Marshal(map[string]any{
		"type":      eventType,
		"data":      data,
		"source":    eb.source,
		"timestamp": time.Now().UTC().Format(time.RFC3339),
	})

	req, err := http.NewRequest("POST", eb.gatewayURL+"/internal/events/emit", bytes.NewReader(payload))
	if err != nil {
		return fmt.Errorf("create request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	if eb.secret != "" {
		req.Header.Set("X-Internal-Secret", eb.secret)
	}

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("emit event: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		return fmt.Errorf("emit event returned %d", resp.StatusCode)
	}

	log.Printf("EventBus: emitted %s", eventType)
	return nil
}
