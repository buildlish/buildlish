package buildlish

import (
	"regexp"
	"strings"
)

// ViewDef is a view definition to send to the gateway.
type ViewDef map[string]any

// AutoGenerateViews creates default list + form views from model schemas.
// Mirrors sdks/python/buildlish/views.py auto_generate_views().
func AutoGenerateViews(models []Model) []ViewDef {
	var views []ViewDef
	for _, m := range models {
		table := m.TableName()
		schema := m.GetSchema()
		name := tableToDisplayName(table)
		views = append(views, generateListView(table, name, schema))
		views = append(views, generateFormView(table, name, schema))
	}
	return views
}

var listHiddenTypes = map[string]bool{
	"text": true, "html": true, "markdown": true, "richtext": true,
	"json": true, "jsonb": true, "binary": true, "file": true,
	"image": true, "password": true, "properties": true,
}

var systemFields = map[string]bool{
	"id": true, "created_at": true, "updated_at": true,
	"created_by": true, "updated_by": true, "deleted_at": true,
	"company_id": true, "tenant_id": true,
}

func generateListView(table, name string, schema Schema) ViewDef {
	fields := map[string]any{}
	count := 0
	for fname, fdef := range schema {
		if systemFields[fname] || fdef.IsVirtual() || listHiddenTypes[fdef.Type] {
			continue
		}
		if count >= 8 {
			break
		}
		fields[fname] = buildFieldWidget(fname, fdef)
		count++
	}

	return ViewDef{
		"id":    table + ".list",
		"model": name,
		"type":  "list",
		"definition": map[string]any{
			"model":  name,
			"type":   "list",
			"name":   name + " List",
			"fields": fields,
			"search": true,
			"create": true,
			"edit":   true,
			"delete": true,
		},
	}
}

func generateFormView(table, name string, schema Schema) ViewDef {
	fields := map[string]any{}
	var headerFields, detailFields []string

	for fname, fdef := range schema {
		if systemFields[fname] {
			continue
		}
		fields[fname] = buildFieldWidget(fname, fdef)

		if fdef.IsVirtual() || listHiddenTypes[fdef.Type] {
			detailFields = append(detailFields, fname)
		} else {
			headerFields = append(headerFields, fname)
		}
	}

	layout := map[string]any{}
	if len(headerFields) > 0 {
		layout["header"] = []map[string]any{{"columns": 2, "fields": headerFields}}
	}
	if len(detailFields) > 0 {
		layout["tabs"] = []map[string]any{{
			"name":   "Details",
			"groups": []map[string]any{{"columns": 2, "fields": detailFields}},
		}}
	}

	def := map[string]any{
		"model":  name,
		"type":   "form",
		"name":   name + " Form",
		"fields": fields,
		"edit":   true,
		"create": true,
		"delete": true,
	}
	if len(layout) > 0 {
		def["layout"] = layout
	}

	return ViewDef{
		"id":         table + ".form",
		"model":      name,
		"type":       "form",
		"definition": def,
	}
}

func buildFieldWidget(name string, fd FieldDef) map[string]any {
	w := map[string]any{
		"name":  name,
		"label": fieldToLabel(name),
		"type":  fd.Type,
	}
	if fd.Required {
		w["required"] = true
	}
	if fd.Readonly {
		w["readonly"] = true
	}
	if fd.Selection != nil {
		w["selection"] = fd.Selection
	}
	if fd.Reference != nil {
		w["relation"] = fd.Reference.Table
	}
	return w
}

var camelRe = regexp.MustCompile(`([a-z])([A-Z])`)

func tableToDisplayName(table string) string {
	t := strings.TrimSuffix(table, "s")
	parts := strings.Split(t, "_")
	var b strings.Builder
	for _, p := range parts {
		if len(p) > 0 {
			b.WriteString(strings.ToUpper(p[:1]) + p[1:])
		}
	}
	return b.String()
}

func fieldToLabel(name string) string {
	label := camelRe.ReplaceAllString(name, "${1} ${2}")
	label = strings.ReplaceAll(label, "_", " ")
	if strings.HasSuffix(strings.ToLower(label), " id") {
		label = label[:len(label)-3]
	}
	// Capitalize first letter of each word
	words := strings.Fields(label)
	for i, w := range words {
		if len(w) > 0 {
			words[i] = strings.ToUpper(w[:1]) + w[1:]
		}
	}
	return strings.TrimSpace(strings.Join(words, " "))
}
