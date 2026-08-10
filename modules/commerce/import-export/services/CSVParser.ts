/**
 * CSVParser — minimal RFC 4180-ish parser. Handles:
 *   • Quoted values with embedded commas / newlines
 *   • Escaped quotes ("foo ""bar"" baz")
 *   • CRLF and LF line endings
 *
 * Streaming-friendly: parse() returns rows; for big files use
 * parseStream() (generator) so we never hold the whole file in
 * RAM. The parse() variant is for the in-line `sourceContent`
 * case the ImportJob row caches for small uploads.
 *
 * No dependency added — too tiny + transparent to justify pulling
 * `csv-parse`.
 */
export class CSVParser {
  static parse(text: string, opts: { delimiter?: string } = {}): { headers: string[]; rows: string[][] } {
    const rows = Array.from(this.tokenize(text, opts.delimiter ?? ','))
    if (rows.length === 0) return { headers: [], rows: [] }
    const [headers, ...rest] = rows
    return { headers, rows: rest }
  }

  static *parseStream(text: string, opts: { delimiter?: string } = {}): Generator<string[]> {
    yield* this.tokenize(text, opts.delimiter ?? ',')
  }

  static serialize(headers: string[], rows: Array<Record<string, any>>): string {
    const lines: string[] = [headers.map((h) => this.cell(h)).join(',')]
    for (const r of rows) {
      lines.push(headers.map((h) => this.cell(r[h])).join(','))
    }
    return lines.join('\n')
  }

  // ── internals ─────────────────────────────────────────────────

  private static *tokenize(text: string, delim: string): Generator<string[]> {
    let i = 0
    const len = text.length
    let row: string[] = []
    let field = ''
    let inQuote = false

    while (i < len) {
      const c = text[i]
      if (inQuote) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue }
          inQuote = false; i++; continue
        }
        field += c; i++; continue
      }
      if (c === '"') { inQuote = true; i++; continue }
      if (c === delim) { row.push(field); field = ''; i++; continue }
      if (c === '\r') { i++; continue }
      if (c === '\n') {
        row.push(field); field = ''
        if (row.length > 1 || row[0] !== '') yield row
        row = []
        i++; continue
      }
      field += c; i++
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field)
      if (row.length > 1 || row[0] !== '') yield row
    }
  }

  private static cell(v: any): string {
    if (v == null) return ''
    const s = typeof v === 'string' ? v : JSON.stringify(v)
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
    return s
  }
}
