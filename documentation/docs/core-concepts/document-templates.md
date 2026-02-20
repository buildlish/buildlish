---
sidebar_position: 9
---

# Document Templates

Document templates produce professional business PDFs (quotations, invoices, orders) with company letterhead, customer details, line-items tables, totals, and terms. Templates are JSON definitions stored in the `report_templates` table and are fully user-editable from **Settings > Reports**.

## How It Works

```
Template (JSON in ReportTemplate.definition)
    |
DocumentContextBuilder   -- fetches record + company + relations
    |
DocumentTemplateEngine   -- resolves {{placeholders}} in section strings
    |
DocumentPdfRenderer      -- paints each section type via PDFKit
    |
PDF Buffer --> streamed to browser
```

1. User clicks **Print** on a form view.
2. Frontend calls `POST /api/v1/:model/print/:id`.
3. The handler finds a `report_templates` record where `model` matches and `definition.type = 'document'`.
4. **DocumentContextBuilder** fetches the record, the current company, and any relations declared in the template's `context` map.
5. **DocumentTemplateEngine** resolves all `{{placeholder}}` expressions in every section.
6. **DocumentPdfRenderer** walks the sections array and renders each one to a PDFKit document.
7. The PDF buffer is streamed back as a file download.

## Template Definition

A document template is a `ReportTemplate` record with `type = 'document'`. The `definition` JSONB field has this shape:

```typescript
{
  type: 'document',

  // Which relations to auto-fetch.  key = context name, value = field on the record.
  context: {
    customer: 'customerId',     // many2one -- fetches the related company
    lines: 'lines',             // one2many -- fetches all child line items
    salesperson: 'salespersonId'
  },

  // Show watermark when record.status is in the list
  watermark: { field: 'status', values: ['draft'] },

  // Auto-fetch currency from this record field for number formatting
  currency: { field: 'currencyId' },

  // Ordered list of sections
  sections: [ ... ]
}
```

### Context Map

The `context` object tells the system which related records to fetch. Keys become names you can reference in placeholders (`{{customer.name}}`). Values are either:

- A **many2one field** (e.g. `customerId`) -- the system looks up the FK in the model schema, finds the related table, and fetches the record.
- A **relation name** (e.g. `lines`) -- the system looks in `static relations` on the model class and fetches the related records.

The **company** is always fetched automatically from the current tenant context. You do not need to declare it.

### Placeholders

All string values in sections support `{{path.to.value}}` expressions:

| Expression | Resolves To |
| --- | --- |
| `{{record.name}}` | The record's `name` field |
| `{{record.orderDate}}` | The record's `orderDate` field |
| `{{company.name}}` | Current company name |
| `{{company.address.street}}` | Company address street (nested JSONB) |
| `{{customer.name}}` | Fetched customer's name |
| `{{customer.address.city}}` | Customer address city |
| `{{salesperson.name}}` | Fetched salesperson's name |

Missing values resolve to an empty string.

## Section Types

### `header`

Company letterhead: logo on the left, company details on the right, accent-colored horizontal rule.

```json
{
  "type": "header",
  "showLogo": true,
  "showCompanyDetails": true,
  "accentColor": "#2563eb"
}
```

The logo is read from `company.logo` (base64-encoded). Company address, phone, email, website, tax ID, and VAT number are displayed automatically.

### `document_info`

Document title and key info fields.

```json
{
  "type": "document_info",
  "title": "SALES ORDER",
  "fields": [
    { "label": "Order #", "value": "{{record.name}}" },
    { "label": "Date", "value": "{{record.orderDate}}" },
    { "label": "Reference", "value": "{{record.reference}}" },
    { "label": "Salesperson", "value": "{{salesperson.name}}" }
  ]
}
```

The title renders large and bold in the accent color on the left. Info fields render as label/value pairs on the right. Fields with empty values are hidden.

### `parties`

Side-by-side address columns (Bill To / Ship To).

```json
{
  "type": "parties",
  "columns": [
    {
      "title": "Bill To",
      "lines": [
        "{{customer.name}}",
        "{{customer.address.street}}",
        "{{customer.address.city}}, {{customer.address.state}} {{customer.address.zip}}",
        "{{customer.address.country}}"
      ]
    },
    {
      "title": "Ship To",
      "lines": [
        "{{record.shippingStreet}}",
        "{{record.shippingCity}}, {{record.shippingState}} {{record.shippingZip}}"
      ]
    }
  ]
}
```

Empty lines are hidden automatically.

### `table`

Line-items table from a one2many relation.

```json
{
  "type": "table",
  "source": "lines",
  "showRowNumbers": true,
  "headerBgColor": "#2563eb",
  "columns": [
    { "field": "productName", "label": "Product", "width": 25 },
    { "field": "description", "label": "Description", "width": 20 },
    { "field": "quantity", "label": "Qty", "width": 8, "align": "right", "format": "number" },
    { "field": "unitOfMeasure", "label": "UoM", "width": 8 },
    { "field": "unitPrice", "label": "Unit Price", "width": 12, "align": "right", "format": "currency" },
    { "field": "discount", "label": "Disc%", "width": 8, "align": "right", "format": "percent" },
    { "field": "taxRate", "label": "Tax%", "width": 8, "align": "right", "format": "percent" },
    { "field": "subtotal", "label": "Subtotal", "width": 12, "align": "right", "format": "currency" }
  ]
}
```

| Property | Description |
| --- | --- |
| `source` | Context key pointing to an array of rows (e.g. `"lines"`) |
| `showRowNumbers` | Prepend a `#` column |
| `headerBgColor` | Background color for the header row (defaults to accent color) |
| `columns[].width` | Percentage of table width (0-100) |
| `columns[].align` | `left`, `right`, or `center` |
| `columns[].format` | `string`, `number`, `currency`, or `percent` |

The table handles page breaks automatically -- the header row is repeated on each new page. Currency columns are formatted using the document's currency (symbol, position, decimals).

### `totals`

Summary amounts, right-aligned.

```json
{
  "type": "totals",
  "rows": [
    { "label": "Subtotal", "value": "{{record.untaxedAmount}}" },
    { "label": "Tax", "value": "{{record.taxAmount}}" },
    { "label": "Total", "value": "{{record.totalAmount}}", "bold": true }
  ]
}
```

Bold rows get a horizontal rule above them. Numeric values are auto-formatted as currency.

### `text`

Plain text block.

```json
{
  "type": "text",
  "content": "Payment Terms: {{record.paymentTerms}}",
  "fontSize": 9,
  "bold": false,
  "align": "left"
}
```

### `html`

Rich text block. Basic HTML tags are converted to plain text for PDF rendering (`<br>` to newlines, tags stripped).

```json
{ "type": "html", "content": "<p>Thank you for your business.</p>" }
```

### `spacer`

Vertical space in points.

```json
{ "type": "spacer", "height": 20 }
```

### `page_break`

Force a new page.

```json
{ "type": "page_break" }
```

### `signature`

Signature block with labeled columns and signature lines.

```json
{
  "type": "signature",
  "columns": [
    { "label": "Customer Signature", "showLine": true },
    { "label": "Authorized Signature", "showLine": true }
  ]
}
```

## Watermark

When `watermark` is defined and the record's field value matches one of the listed values, a diagonal watermark (e.g. "DRAFT") is rendered across every page.

```json
"watermark": { "field": "status", "values": ["draft"] }
```

## API

### Print a record

```
POST /api/v1/:model/print/:id
Content-Type: application/json
Authorization: Bearer <token>

{
  "paperSizeId": "<optional UUID>",
  "options": {
    "accentColor": "#8b5cf6"
  }
}
```

**Response:** PDF file download.

If no document template exists for the model, returns a 400 error.

### Paper Size

Pass `paperSizeId` in the request body to override the default A4 size. Paper sizes are managed in the `paper_sizes` table. The template can also specify a default via `paperSizeId` on the `report_templates` record.

## Creating a Custom Template

1. Go to **Settings > Reports** (or the module's Reports menu).
2. Click **Create**.
3. Set **Type** to `Document`.
4. Set **Model** to the target table name (e.g. `sales_orders`).
5. In the **Definition** tab, paste your JSON template.
6. Save.

Now when you open a record of that model and click **Print**, your template will be used.

### Example: Minimal Invoice Template

```json
{
  "type": "document",
  "context": {
    "customer": "customerId",
    "lines": "lines"
  },
  "currency": { "field": "currencyId" },
  "sections": [
    { "type": "header", "showLogo": true },
    {
      "type": "document_info",
      "title": "INVOICE",
      "fields": [
        { "label": "Invoice #", "value": "{{record.name}}" },
        { "label": "Date", "value": "{{record.invoiceDate}}" }
      ]
    },
    {
      "type": "parties",
      "columns": [
        { "title": "Bill To", "lines": ["{{customer.name}}", "{{customer.email}}"] }
      ]
    },
    {
      "type": "table",
      "source": "lines",
      "columns": [
        { "field": "description", "label": "Description", "width": 50 },
        { "field": "quantity", "label": "Qty", "width": 15, "align": "right", "format": "number" },
        { "field": "unitPrice", "label": "Price", "width": 15, "align": "right", "format": "currency" },
        { "field": "subtotal", "label": "Total", "width": 20, "align": "right", "format": "currency" }
      ]
    },
    {
      "type": "totals",
      "rows": [
        { "label": "Total", "value": "{{record.totalAmount}}", "bold": true }
      ]
    }
  ]
}
```

## Architecture

| File | Purpose |
| --- | --- |
| `packages/core/src/reporting/document-types.ts` | TypeScript interfaces for all section types |
| `packages/core/src/reporting/DocumentContextBuilder.ts` | Fetches record, company, and relations |
| `packages/core/src/reporting/DocumentTemplateEngine.ts` | Resolves `{{placeholder}}` expressions |
| `packages/core/src/reporting/renderers/DocumentPdfRenderer.ts` | Renders sections to PDF via PDFKit |
| `packages/core/src/api/handlers/print.ts` | API handler for `POST /:model/print/:id` |
| `modules/base/models/ReportTemplate.model.ts` | Template storage model (`type: 'document'`) |
| `modules/sales/data/reports.ts` | Seeded Sales Order and Quotation templates |

## Seeded Templates

The sales module ships with two document templates:

| Template | Model | Accent Color |
| --- | --- | --- |
| Sales Order | `sales_orders` | `#2563eb` (blue) |
| Sales Quotation | `sales_quotations` | `#8b5cf6` (purple) |

Both include: company letterhead, document info, bill-to/ship-to addresses, line-items table with row numbers, totals, payment/delivery terms, notes, and a draft watermark.
