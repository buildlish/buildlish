package buildlish

import "fmt"

// FieldDef describes a single model field — mirrors the TS/Python FieldDefinition.
type FieldDef struct {
	Type      string            `json:"type"`
	Required  bool              `json:"required,omitempty"`
	Unique    bool              `json:"unique,omitempty"`
	Readonly  bool              `json:"readonly,omitempty"`
	Virtual   bool              `json:"virtual,omitempty"`
	Length    int               `json:"length,omitempty"`
	Precision int               `json:"precision,omitempty"`
	Scale     int               `json:"scale,omitempty"`
	Default   any               `json:"default,omitempty"`
	Selection [][]string        `json:"selection,omitempty"`
	Reference *FieldRef         `json:"reference,omitempty"`
	Label     string            `json:"label,omitempty"`
}

// FieldRef represents a foreign key reference.
type FieldRef struct {
	Table string `json:"table"`
	Field string `json:"field,omitempty"`
}

// Schema is a mapping of field name to definition.
type Schema map[string]FieldDef

// sqlTypeMap mirrors sdks/python/buildlish/fields.py SQL_TYPE_MAP.
var sqlTypeMap = map[string]string{
	"uuid":       "UUID DEFAULT gen_random_uuid()",
	"string":     "VARCHAR(255)",
	"char":       "VARCHAR(255)",
	"text":       "TEXT",
	"integer":    "INTEGER",
	"int":        "INTEGER",
	"smallint":   "SMALLINT",
	"bigint":     "BIGINT",
	"number":     "NUMERIC",
	"decimal":    "NUMERIC",
	"float":      "DOUBLE PRECISION",
	"double":     "DOUBLE PRECISION",
	"money":      "NUMERIC(15,2)",
	"monetary":   "NUMERIC(15,2)",
	"boolean":    "BOOLEAN DEFAULT false",
	"date":       "DATE",
	"time":       "TIME",
	"datetime":   "TIMESTAMP WITH TIME ZONE",
	"timestamp":  "TIMESTAMP WITH TIME ZONE",
	"json":       "JSONB",
	"jsonb":      "JSONB",
	"array":      "JSONB",
	"enum":       "VARCHAR(100)",
	"selection":  "VARCHAR(100)",
	"email":      "VARCHAR(255)",
	"phone":      "VARCHAR(50)",
	"url":        "VARCHAR(500)",
	"slug":       "VARCHAR(255)",
	"password":   "VARCHAR(255)",
	"color":      "VARCHAR(20)",
	"many2one":   "UUID",
	"one2many":   "",
	"many2many":  "",
	"file":       "JSONB",
	"image":      "JSONB",
	"html":       "TEXT",
	"markdown":   "TEXT",
	"rating":     "SMALLINT",
	"progress":   "INTEGER DEFAULT 0",
	"tags":       "JSONB DEFAULT '[]'::jsonb",
	"properties": "JSONB DEFAULT '{}'::jsonb",
}

// GetSQLType returns the PostgreSQL column type for a field, or "" for virtual fields.
func (f FieldDef) GetSQLType() string {
	if f.IsVirtual() {
		return ""
	}

	base, ok := sqlTypeMap[f.Type]
	if !ok {
		return "VARCHAR(255)"
	}

	if (f.Type == "string" || f.Type == "char") && f.Length > 0 {
		return fmt.Sprintf("VARCHAR(%d)", f.Length)
	}
	if (f.Type == "decimal" || f.Type == "numeric" || f.Type == "number") && f.Precision > 0 {
		scale := f.Scale
		if scale == 0 {
			scale = 2
		}
		return fmt.Sprintf("NUMERIC(%d,%d)", f.Precision, scale)
	}

	return base
}

// IsVirtual returns true if this field has no DB column.
func (f FieldDef) IsVirtual() bool {
	if f.Virtual {
		return true
	}
	return f.Type == "one2many" || f.Type == "many2many"
}
