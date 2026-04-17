package buildlish

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// identifierRe validates SQL identifiers (field/table names).
var identifierRe = regexp.MustCompile(`^[a-zA-Z_][a-zA-Z0-9_]*$`)

// isValidField checks if a field name exists in the schema or is a system field.
func isValidField(name string, schema Schema) bool {
	if _, ok := schema[name]; ok {
		return true
	}
	switch name {
	case "id", "created_at", "updated_at", "deleted_at", "company_id", "tenant_id":
		return true
	}
	return false
}

// sanitizeOrderBy validates and sanitizes an ORDER BY clause against the schema.
// Returns empty string if the input is invalid.
func sanitizeOrderBy(orderBy string, schema Schema) string {
	parts := strings.Split(orderBy, ",")
	var safe []string
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		tokens := strings.Fields(part)
		if len(tokens) == 0 || len(tokens) > 2 {
			continue
		}
		field := strings.Trim(tokens[0], `"`)
		if !identifierRe.MatchString(field) || !isValidField(field, schema) {
			continue
		}
		dir := "ASC"
		if len(tokens) == 2 {
			d := strings.ToUpper(tokens[1])
			if d == "ASC" || d == "DESC" {
				dir = d
			} else {
				continue
			}
		}
		safe = append(safe, fmt.Sprintf(`"%s" %s`, field, dir))
	}
	return strings.Join(safe, ", ")
}

// CreateTable creates the table for a model if it doesn't exist.
// Mirrors BaseModel.create_table() in the Python SDK.
func CreateTable(ctx context.Context, m Model) error {
	table := m.TableName()
	schema := m.GetSchema()
	opts := m.GetOptions()

	var cols []string
	cols = append(cols, `"id" UUID PRIMARY KEY DEFAULT gen_random_uuid()`)

	for name, field := range schema {
		if name == "id" {
			continue
		}
		sqlType := field.GetSQLType()
		if sqlType == "" {
			continue // virtual
		}
		col := fmt.Sprintf(`"%s" %s`, name, sqlType)
		if field.Required {
			col += " NOT NULL"
		}
		if field.Unique {
			col += " UNIQUE"
		}
		cols = append(cols, col)

		if field.Reference != nil {
			refField := field.Reference.Field
			if refField == "" {
				refField = "id"
			}
			cols = append(cols, fmt.Sprintf(
				`CONSTRAINT "fk_%s_%s" FOREIGN KEY ("%s") REFERENCES "%s"("%s") ON DELETE SET NULL`,
				table, name, name, field.Reference.Table, refField,
			))
		}
	}

	if opts.Timestamps {
		cols = append(cols, `"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()`)
		cols = append(cols, `"updated_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()`)
	}
	if opts.SoftDelete {
		cols = append(cols, `"deleted_at" TIMESTAMP WITH TIME ZONE`)
	}

	sql := fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (%s)`, table, strings.Join(cols, ", "))
	_, err := DB.Exec(ctx, sql)
	return err
}

// Record is a generic map representing a database row.
type Record map[string]any

// Create inserts a new record and returns it.
func Create(ctx context.Context, m Model, data Record) (Record, error) {
	table := m.TableName()
	schema := m.GetSchema()
	opts := m.GetOptions()

	id, ok := data["id"].(string)
	if !ok || id == "" {
		id = uuid.New().String()
	}
	delete(data, "id")
	delete(data, "created_at")
	delete(data, "updated_at")

	// Strip virtual and unknown fields
	clean := Record{}
	for k, v := range data {
		fd, exists := schema[k]
		if !exists {
			continue
		}
		if fd.IsVirtual() {
			continue
		}
		// Serialize maps/slices to JSON for JSONB columns
		clean[k] = maybeJSON(v, fd)
	}

	colNames := []string{`"id"`}
	placeholders := []string{"$1"}
	args := []any{id}
	i := 2
	for k, v := range clean {
		colNames = append(colNames, fmt.Sprintf(`"%s"`, k))
		placeholders = append(placeholders, fmt.Sprintf("$%d", i))
		args = append(args, v)
		i++
	}

	_ = opts // timestamps handled by DB defaults

	sql := fmt.Sprintf(
		`INSERT INTO "%s" (%s) VALUES (%s) RETURNING *`,
		table, strings.Join(colNames, ", "), strings.Join(placeholders, ", "),
	)

	return queryRow(ctx, sql, args)
}

// FindAll retrieves multiple records with optional filtering, ordering, and pagination.
func FindAll(ctx context.Context, m Model, opts FindOptions) ([]Record, error) {
	table := m.TableName()
	schema := m.GetSchema()
	modelOpts := m.GetOptions()

	var clauses []string
	var args []any
	idx := 0

	if modelOpts.SoftDelete {
		clauses = append(clauses, `"deleted_at" IS NULL`)
	}

	for field, val := range opts.Where {
		// Validate field name against schema
		if !isValidField(field, schema) {
			continue
		}
		idx++
		if val == nil {
			clauses = append(clauses, fmt.Sprintf(`"%s" IS NULL`, field))
		} else {
			clauses = append(clauses, fmt.Sprintf(`"%s" = $%d`, field, idx))
			args = append(args, val)
		}
	}

	sql := fmt.Sprintf(`SELECT * FROM "%s"`, table)
	if len(clauses) > 0 {
		sql += " WHERE " + strings.Join(clauses, " AND ")
	}

	if opts.OrderBy != "" {
		if sanitized := sanitizeOrderBy(opts.OrderBy, schema); sanitized != "" {
			sql += " ORDER BY " + sanitized
		}
	}

	limit := opts.Limit
	if limit <= 0 {
		limit = 100
	}
	offset := opts.Offset
	if offset < 0 {
		offset = 0
	}
	idx++
	sql += fmt.Sprintf(" LIMIT $%d", idx)
	args = append(args, limit)
	idx++
	sql += fmt.Sprintf(" OFFSET $%d", idx)
	args = append(args, offset)

	return queryRows(ctx, sql, args)
}

// FindByID retrieves a single record by primary key.
func FindByID(ctx context.Context, m Model, id string) (Record, error) {
	table := m.TableName()
	modelOpts := m.GetOptions()

	clauses := []string{`"id" = $1`}
	if modelOpts.SoftDelete {
		clauses = append(clauses, `"deleted_at" IS NULL`)
	}
	sql := fmt.Sprintf(`SELECT * FROM "%s" WHERE %s`, table, strings.Join(clauses, " AND "))

	return queryRow(ctx, sql, []any{id})
}

// Update modifies a record by ID and returns the updated row.
func Update(ctx context.Context, m Model, id string, data Record) (Record, error) {
	table := m.TableName()
	schema := m.GetSchema()
	opts := m.GetOptions()

	delete(data, "id")
	delete(data, "created_at")

	clean := Record{}
	for k, v := range data {
		fd, exists := schema[k]
		if !exists {
			continue
		}
		if fd.IsVirtual() {
			continue
		}
		clean[k] = maybeJSON(v, fd)
	}

	if opts.Timestamps {
		clean["updated_at"] = time.Now().UTC()
	}

	if len(clean) == 0 {
		return FindByID(ctx, m, id)
	}

	var setParts []string
	var args []any
	idx := 0
	for k, v := range clean {
		idx++
		setParts = append(setParts, fmt.Sprintf(`"%s" = $%d`, k, idx))
		args = append(args, v)
	}
	idx++
	args = append(args, id)

	sql := fmt.Sprintf(
		`UPDATE "%s" SET %s WHERE "id" = $%d RETURNING *`,
		table, strings.Join(setParts, ", "), idx,
	)

	return queryRow(ctx, sql, args)
}

// Delete soft-deletes (or hard-deletes) a record by ID.
func Delete(ctx context.Context, m Model, id string) error {
	table := m.TableName()
	opts := m.GetOptions()

	var sql string
	if opts.SoftDelete {
		sql = fmt.Sprintf(`UPDATE "%s" SET "deleted_at" = NOW() WHERE "id" = $1 AND "deleted_at" IS NULL`, table)
	} else {
		sql = fmt.Sprintf(`DELETE FROM "%s" WHERE "id" = $1`, table)
	}

	_, err := DB.Exec(ctx, sql, id)
	return err
}

// Count returns the number of matching records.
func Count(ctx context.Context, m Model, where map[string]any) (int, error) {
	table := m.TableName()
	schema := m.GetSchema()
	opts := m.GetOptions()

	var clauses []string
	var args []any
	idx := 0

	if opts.SoftDelete {
		clauses = append(clauses, `"deleted_at" IS NULL`)
	}
	for field, val := range where {
		if !isValidField(field, schema) {
			continue
		}
		idx++
		if val == nil {
			clauses = append(clauses, fmt.Sprintf(`"%s" IS NULL`, field))
		} else {
			clauses = append(clauses, fmt.Sprintf(`"%s" = $%d`, field, idx))
			args = append(args, val)
		}
	}

	sql := fmt.Sprintf(`SELECT COUNT(*) FROM "%s"`, table)
	if len(clauses) > 0 {
		sql += " WHERE " + strings.Join(clauses, " AND ")
	}

	var count int
	err := DB.QueryRow(ctx, sql, args...).Scan(&count)
	return count, err
}

// FindOptions configures a FindAll query.
type FindOptions struct {
	Where   map[string]any
	OrderBy string // e.g. `"name" ASC`
	Limit   int
	Offset  int
}

// ── helpers ──

func queryRow(ctx context.Context, sql string, args []any) (Record, error) {
	rows, err := DB.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	if !rows.Next() {
		return nil, pgx.ErrNoRows
	}

	return scanRow(rows)
}

func queryRows(ctx context.Context, sql string, args []any) ([]Record, error) {
	rows, err := DB.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var results []Record
	for rows.Next() {
		rec, err := scanRow(rows)
		if err != nil {
			return nil, err
		}
		results = append(results, rec)
	}
	return results, rows.Err()
}

func scanRow(rows pgx.Rows) (Record, error) {
	descs := rows.FieldDescriptions()
	vals, err := rows.Values()
	if err != nil {
		return nil, err
	}

	rec := make(Record, len(descs))
	for i, desc := range descs {
		key := string(desc.Name)
		val := vals[i]
		// Convert UUIDs and times to strings for JSON compat
		switch v := val.(type) {
		case [16]byte:
			rec[key] = uuid.UUID(v).String()
		case time.Time:
			rec[key] = v.Format(time.RFC3339)
		default:
			rec[key] = v
		}
	}
	return rec, nil
}

func maybeJSON(v any, fd FieldDef) any {
	switch fd.Type {
	case "json", "jsonb", "array", "tags", "properties", "file", "image":
		switch vv := v.(type) {
		case map[string]any, []any:
			b, _ := json.Marshal(vv)
			return string(b)
		}
	}
	return v
}
