# UI inventory — view types, primitives, fields

Every screen in the app composes from one of three pools. This is the
authoritative list — if you're about to build a new component, scan
here first to make sure it doesn't already exist (or alias to something
that does).

---

## View types

The `view_type` value on a menu / view definition picks a renderer.
`ViewRenderer` resolves `view.<type>` from `ComponentRegistry`; the
defaults are registered in
[`modules/web/core/bootstrap.ts`](../modules/web/core/bootstrap.ts).

### Generic
| Type | File | Notes |
| --- | --- | --- |
| `list` | views/list | Table browse view. |
| `form` | views/form | Single-record detail / edit form. |
| `search` | views/search | Advanced search / filter UI. |
| `modal` | views/modal | **NEW** — Form view wrapped in a Dialog. Quick-create / quick-edit. Pass `size: 'sm' \| 'md' \| 'lg' \| 'xl' \| 'full'` in the definition. |
| `report` | views/report | Report builder / renderer. |
| `dashboard` | views/dashboard | KPI dashboard with widgets. Pairs with `insights` for AI variants. |

### Boards & grids
| Type | File | Notes |
| --- | --- | --- |
| `kanban` | views/kanban | Kanban board with swimlanes. |
| `board` | views/kanban | Alias of `kanban`. |
| `table` | views/table | Excel-style inline-editable grid. Best for ≤ ~1000 rows. |
| `spreadsheet` | views/spreadsheet | **NEW** — Virtualized editable grid for 10k+ rows, formula bar, Excel-style cell refs (A1, B12). |

### Date-driven
| Type | File | Notes |
| --- | --- | --- |
| `calendar` | views/calendar | Month / week / day calendar. |
| `timeline` | views/timeline | Horizontal time-ordered scroll. |
| `activity` | views/activity | Vertical activity feed. |
| `gantt` | views/gantt | Drag-resize Gantt with dependencies. |
| `roadmap` | views/gantt | Alias of `gantt`. |
| `heatmap` | views/heatmap | Calendar heatmap (commits-style). |

### Visual / media
| Type | File | Notes |
| --- | --- | --- |
| `gallery` | views/gallery | Image gallery grid. |
| `box` | views/box | Large detail cards (Notion-style). |
| `card` | views/box | Alias of `box`. |
| `map` | views/map | Geographic map view. |

### Hierarchies
| Type | File | Notes |
| --- | --- | --- |
| `tree` | views/tree | Folder-style left-to-right tree. |
| `org_chart` | views/org_chart | Top-down org chart. |
| `hierarchy` | views/org_chart | Alias of `org_chart`. |
| `mindmap` | views/mindmap | **NEW** — Radial node graph driven by `parent_id`. Built on `@xyflow/react`. |

### Activity & messaging
| Type | File | Notes |
| --- | --- | --- |
| `chat` | views/chat | Chat / DM interface. |
| `thread` | views/chat | Alias of `chat`. |
| `stream` | views/stream | Event-feed stream. |
| `inbox` | views/stream | Alias of `stream`. |

### Analytics
| Type | File | Notes |
| --- | --- | --- |
| `pivot` | views/pivot | Pivot table with row + column groupings. |
| `graph` | views/graph | Chart / graph (line, bar, area). |
| `funnel` | views/funnel | Conversion funnel chart. |
| `workload` | views/workload | Workload / capacity view. |

### Rich content / canvas
| Type | File | Notes |
| --- | --- | --- |
| `doc` | views/doc | Long-form document editor. |
| `page` | views/doc | Alias of `doc`. |
| `embed` | views/embed | Embedded iframe / external content. |
| `whiteboard` | views/whiteboard | **NEW** — Freeform canvas (pen, shapes, text, sticky, eraser, undo/redo). Vanilla `<canvas>`, no excalidraw/tldraw dep. |

When a `view_type` isn't registered, the renderer falls back to a
"View type not supported" card — never blanks the screen.

---

## UI primitives (`components/ui/*`)

Shadcn-style — every component is owned in-tree (no `@radix/...` direct
re-exports) so theming and RTL behavior are consistent.

### Layout & structure
`alert`, `alert-dialog`, `avatar`, `badge`, `breadcrumb`, `card`,
`collapsible`, `dialog`, `dropdown-menu`, `hover-card`, `popover`,
`resizable`, `scroll-area`, `separator`, `sheet`, `sidebar`,
`tooltip`, **`drawer`** *(NEW — side-panel alias of `sheet` with `side="right"` default)*.

### Inputs & selection
`button`, `checkbox`, `combobox`, `command`, `date-picker`,
**`date-range-picker`** *(NEW — two-date selector + preset rail: today, last 7 days, this month, etc.)*,
`form`, `input`, `month-picker`, `multi-select`, `number-pad`,
`password-input`, `select`, `slider`, `switch`, `textarea`,
`time-picker`, `toggle`, `toggle-group`,
**`rich-text-editor`** *(NEW — Tiptap WYSIWYG, sane toolbar)*,
**`code-editor`** *(NEW — textarea with tab/indent, line numbers, bracket pairing)*.

### Display & feedback
`calendar`, `chart`, `data-pagination`, `error-message`,
`file-uploader`, **`image-cropper`** *(NEW — standalone cropper, imperative `toDataURL()` handle, no deps)*,
**`kbd`** *(NEW — keyboard shortcut chips with ⌘ ⌃ ⌥ ⇧ glyph substitution)*,
`label`, `progress`, `rating`, `skeleton`, `sonner`, `status-indicator`,
**`stepper`** *(NEW — horizontal or vertical wizard / onboarding progress indicator)*,
`table`, `tabs`, `tree`.

### Why these and not more

Every "missing" primitive a feature wants gets eyeballed first: does
this thing actually belong in the design system, or is it one feature's
need? Generic = goes here. Feature-specific = lives in the feature's
own `components/` dir.

---

## Field components (`components/views/fields/*`)

These render inside `FormView` based on the schema's `type`. The
mapping lives in `bootstrap.ts > registerBuiltinFields`. Modules
override per-model via `field.<type>:<model>` keys.

### Primitives
`StringField`, `EmailField`, `PasswordField`, `BooleanField`,
`SelectionField`, `TextField`, `NumberField`, `DateField`, `TimeField`,
`DurationField`.

### Relations
`Many2OneField`, `One2ManyField`, `Many2ManyField`.

### Rich / media
`HtmlField`, `JsonField`, `FileField`, `ImageCropperField`,
`SignatureField`, `BarcodeField`, `RatingField`, `TagField`,
`PageBuilderField`.

### Domain
`PhoneField`, `UrlField`, `ColorField`, `SlugField`, `MoneyField`,
`AddressField`, `UuidField`, `DynamicLinkField`, `TranslationEditor`,
**`PercentageField`** *(NEW — input with `%` suffix; `mode: 'fraction'` divides by 100 on commit (0.0825 ↔ "8.25%"); `mode: 'whole'` skips the divide)*,
**`ComputeField`** *(NEW — read-only display for `compute: '…'` fields, with a "computing" spinner and a formula hint)*.

### How to add a new field type

1. Create `components/views/fields/MyField.tsx` (mirror `BooleanField`
   for the simplest pattern).
2. Re-export from `components/views/fields/index.ts`.
3. Add to the `fields` map in `bootstrap.ts > registerBuiltinFields`
   under a `field.<type>` key (and alias keys for synonyms).
4. The Studio auto-picks it up — no separate registration needed.

---

## Decision checklist before building a new component

1. **Is there already a view type that fits?** If yes, alias it in
   `bootstrap.ts` (e.g. `view.X` → existing component).
2. **Is the missing capability really at the design-system level?** If
   the answer is "only my feature needs it," build it inside the
   feature, not under `components/ui`.
3. **Does a 3rd-party lib give us 80% in one import?** Prefer
   Tiptap / xyflow / radix over hand-rolling. Both are already in the
   workspace `package.json` — adopting a new big dep needs a code
   review.
4. **Update this file** when you add anything new. The inventory only
   stays useful if it tracks reality.
