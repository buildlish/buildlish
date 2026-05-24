# Theme Pack — Attribution

The 10 themes in this directory are vendored from
**[open-design](https://github.com/nexu-io/open-design)** (Apache-2.0).

The token files in each `<id>.ts` module are derived from
`open-design/design-systems/<source-slug>/tokens.css`, embedded as
template literals with backticks escaped. Only the comments at the
top of each file are Buildlish-authored; the CSS payload between the
template-literal delimiters is unmodified upstream content.

| Buildlish id | open-design source                     | Mode  |
|--------------|----------------------------------------|-------|
| `stripe`     | `design-systems/stripe/tokens.css`     | light |
| `linear`     | `design-systems/linear-app/tokens.css` | dark  |
| `notion`     | `design-systems/notion/tokens.css`     | light |
| `vercel`     | `design-systems/vercel/tokens.css`     | both  |
| `apple`      | `design-systems/apple/tokens.css`      | light |
| `airbnb`     | `design-systems/airbnb/tokens.css`     | light |
| `cursor`     | `design-systems/cursor/tokens.css`     | dark  |
| `claude`     | `design-systems/claude/tokens.css`     | light |
| `arc`        | `design-systems/arc/tokens.css`        | light |
| `bento`      | `design-systems/bento/tokens.css`      | light |

Each token file in open-design carries its own per-system documentation
header inside the CSS — that documentation is preserved in our vendored
copies so the brand decisions stay readable.

## License

open-design ships under **Apache License 2.0**. A copy of the license
is reproduced below for convenience; see
[the upstream LICENSE](https://github.com/nexu-io/open-design/blob/main/LICENSE)
for the canonical text.

```
                             Apache License
                       Version 2.0, January 2004
                    http://www.apache.org/licenses/

  Licensed under the Apache License, Version 2.0 (the "License"); you
  may not use this file except in compliance with the License. You may
  obtain a copy of the License at

      http://www.apache.org/licenses/LICENSE-2.0

  Unless required by applicable law or agreed to in writing, software
  distributed under the License is distributed on an "AS IS" BASIS,
  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
  implied. See the License for the specific language governing
  permissions and limitations under the License.
```

## Re-vendoring upstream changes

When upstream open-design updates a theme, run:

```bash
SRC=/path/to/open-design/design-systems
DST=modules/web/core/ThemeKit/themes
for pair in stripe:stripe linear-app:linear notion:notion vercel:vercel \
            apple:apple airbnb:airbnb cursor:cursor claude:claude \
            arc:arc bento:bento; do
  s="${pair%:*}"; o="${pair#*:}"
  {
    printf "/** vendored from %s — see ATTRIBUTION.md */\nexport const css = \`\n" "$s"
    sed -e 's/`/\\`/g' -e 's/\${/\\${/g' "$SRC/$s/tokens.css"
    printf "\n\`\n"
  } > "$DST/$o.ts"
done
```

Then rebuild — every consumer picks up the new tokens automatically.

## Adding a new theme

The upstream catalog has ~152 systems. To bring a new one in:

1. Pick a system at `open-design/design-systems/<slug>/tokens.css`.
2. Run the snippet above with just that pair.
3. Add an entry to `themes/index.ts` with id, name, description,
   category, mode, and the imported css string.

That's it. No changes to `ThemeProvider`, no schema migration —
because every open-design system already conforms to the schema we
adopted.
