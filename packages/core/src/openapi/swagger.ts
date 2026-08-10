/**
 * Tiny Swagger UI shell. Loads the official assets from a CDN so the
 * core bundle stays small — no `swagger-ui-dist` in the dep tree.
 *
 * If your deployment isn't allowed to reach a public CDN, mirror the
 * assets behind your own gateway and pass the URLs via env:
 *
 *   SWAGGER_UI_CSS=https://yourcdn/swagger-ui.css
 *   SWAGGER_UI_JS=https://yourcdn/swagger-ui-bundle.js
 *
 * `renderRedoc` is a similar shell for ReDoc — same trick, different
 * library. ReDoc reads better for long flat specs; Swagger UI is
 * better for interactive try-it-out.
 */
const SWAGGER_CSS = process.env.SWAGGER_UI_CSS || 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css'
const SWAGGER_JS  = process.env.SWAGGER_UI_JS  || 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js'
const REDOC_JS    = process.env.REDOC_JS       || 'https://cdn.jsdelivr.net/npm/redoc@2/bundles/redoc.standalone.js'

export function renderSwaggerUI(specUrl: string, title = 'Buildlish API'): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="${SWAGGER_CSS}" />
  <style>body{margin:0;background:#fafafa}</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_JS}"></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: ${JSON.stringify(specUrl)},
      dom_id: '#swagger-ui',
      deepLinking: true,
      persistAuthorization: true,
      tryItOutEnabled: true,
      filter: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    })
  </script>
</body>
</html>`
}

export function renderRedoc(specUrl: string, title = 'Buildlish API'): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>body{margin:0}</style>
</head>
<body>
  <redoc spec-url="${escapeAttr(specUrl)}"></redoc>
  <script src="${REDOC_JS}"></script>
</body>
</html>`
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
}
function escapeAttr(s: string): string {
  return s.replace(/"/g, '&quot;')
}
