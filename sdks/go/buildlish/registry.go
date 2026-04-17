package buildlish

import "sync"

// Model is the interface every Buildlish model must satisfy.
type Model interface {
	TableName() string
	GetSchema() Schema
	GetOptions() ModelOptions
}

// ModelOptions mirrors BaseModel._options in Python/TS.
type ModelOptions struct {
	Timestamps  bool
	SoftDelete  bool
	MultiTenant bool
	ACL         bool
	Audit       bool
}

// DefaultModelOptions returns sensible defaults matching the TS/Python SDKs.
func DefaultModelOptions() ModelOptions {
	return ModelOptions{
		Timestamps:  true,
		SoftDelete:  true,
		MultiTenant: false,
		ACL:         true,
		Audit:       true,
	}
}

var (
	registry   = map[string]Model{}
	registryMu sync.RWMutex
)

// RegisterModel adds a model to the local registry.
func RegisterModel(m Model) {
	registryMu.Lock()
	defer registryMu.Unlock()
	registry[m.TableName()] = m
}

// GetModel returns a registered model by table name.
func GetModel(tableName string) (Model, bool) {
	registryMu.RLock()
	defer registryMu.RUnlock()
	m, ok := registry[tableName]
	return m, ok
}

// AllModels returns all registered models.
func AllModels() map[string]Model {
	registryMu.RLock()
	defer registryMu.RUnlock()
	cp := make(map[string]Model, len(registry))
	for k, v := range registry {
		cp[k] = v
	}
	return cp
}
