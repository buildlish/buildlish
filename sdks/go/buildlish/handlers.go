package buildlish

import (
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strconv"

	"github.com/jackc/pgx/v5"
)

// HandleList handles GET /api/v1/:model — list records with pagination.
func HandleList(m Model) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		page, _ := strconv.Atoi(q.Get("page"))
		if page < 1 {
			page = 1
		}
		limit, _ := strconv.Atoi(q.Get("limit"))
		if limit <= 0 {
			limit = 20
		}
		if limit > 100 {
			limit = 100
		}
		offset := (page - 1) * limit

		var where map[string]any
		if f := q.Get("filter"); f != "" {
			if err := json.Unmarshal([]byte(f), &where); err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid filter JSON"})
				return
			}
		}

		orderBy := ""
		if s := q.Get("sort"); s != "" {
			orderBy = s // validated against schema in FindAll/sanitizeOrderBy
		}

		data, err := FindAll(r.Context(), m, FindOptions{
			Where: where, OrderBy: orderBy, Limit: limit, Offset: offset,
		})
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		if data == nil {
			data = []Record{}
		}

		total, _ := Count(r.Context(), m, where)
		totalPages := 0
		if limit > 0 {
			totalPages = int(math.Ceil(float64(total) / float64(limit)))
		}

		writeJSON(w, 200, map[string]any{
			"success": true,
			"data":    data,
			"total":   total,
			"limit":   limit,
			"offset":  offset,
			"count":   len(data),
			"meta": map[string]any{
				"total":       total,
				"page":        page,
				"limit":       limit,
				"pages":       totalPages,
				"hasNext":     page < totalPages,
				"hasPrevious": page > 1,
			},
		})
	}
}

// HandleGet handles GET /api/v1/:model/:id.
func HandleGet(m Model) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		rec, err := FindByID(r.Context(), m, id)
		if err == pgx.ErrNoRows {
			writeJSON(w, 404, map[string]any{"success": false, "error": "Record not found"})
			return
		}
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "data": rec})
	}
}

// HandleCreate handles POST /api/v1/:model.
func HandleCreate(m Model) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var body Record
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body"})
			return
		}

		rec, err := Create(r.Context(), m, body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 201, map[string]any{"success": true, "data": rec})
	}
}

// HandleUpdate handles PUT /api/v1/:model/:id.
func HandleUpdate(m Model) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		var body Record
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body"})
			return
		}

		rec, err := Update(r.Context(), m, id, body)
		if err == pgx.ErrNoRows {
			writeJSON(w, 404, map[string]any{"success": false, "error": "Record not found"})
			return
		}
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "data": rec})
	}
}

// HandleDelete handles DELETE /api/v1/:model/:id.
func HandleDelete(m Model) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")

		_, err := FindByID(r.Context(), m, id)
		if err == pgx.ErrNoRows {
			writeJSON(w, 404, map[string]any{"success": false, "error": "Record not found"})
			return
		}
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": fmt.Sprintf("Lookup failed: %v", err)})
			return
		}

		if err := Delete(r.Context(), m, id); err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "message": "Record deleted"})
	}
}

// HandleCount handles GET /api/v1/:model/count.
func HandleCount(m Model) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var where map[string]any
		if f := r.URL.Query().Get("filter"); f != "" {
			if err := json.Unmarshal([]byte(f), &where); err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid filter JSON"})
				return
			}
		}
		count, err := Count(r.Context(), m, where)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "data": count, "count": count})
	}
}
