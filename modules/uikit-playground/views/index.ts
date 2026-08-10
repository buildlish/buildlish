/**
 * Playground view definitions — one per new v0.2 view type. Each
 * points at a real workspace model with actual data so we're testing
 * against production-shaped rows, not hand-crafted samples.
 */

export const allViews = [
  // ── Modal ────────────────────────────────────────────────────────
  // A minimal user-create form dressed as a modal. When the user
  // clicks this menu the renderer picks ModalView, which wraps
  // FormView in a Dialog sized 'md'.
  {
    id: 'uikit.users.modal',
    name: 'uikit.users.modal',
    model: 'users',
    type: 'modal',
    is_default: false,
    definition: {
      id: 'uikit.users.modal',
      name: 'uikit.users.modal',
      model: 'users',
      type: 'modal',
      title: 'New user (modal demo)',
      description: 'Modal view = FormView in a Dialog. `size: md` by default.',
      size: 'md',
      fields: {
        email:     { type: 'email',    string: 'Email',      required: true },
        firstName: { type: 'string',   string: 'First name', required: true },
        lastName:  { type: 'string',   string: 'Last name' },
        isActive:  { type: 'boolean',  string: 'Active' },
      },
    },
  },

  // ── Spreadsheet ─────────────────────────────────────────────────
  // Renders the `menus` table as an editable virtualized grid. The
  // formula bar shows the active cell ref (A1, B2, …) and the value.
  {
    id: 'uikit.menus.spreadsheet',
    name: 'uikit.menus.spreadsheet',
    model: 'menus',
    type: 'spreadsheet',
    is_default: false,
    definition: {
      id: 'uikit.menus.spreadsheet',
      name: 'uikit.menus.spreadsheet',
      model: 'menus',
      type: 'spreadsheet',
      limit: 2000,
      rowHeight: 30,
      fields: {
        code:      { type: 'string',  string: 'Code' },
        name:      { type: 'string',  string: 'Name' },
        icon:      { type: 'string',  string: 'Icon' },
        model:     { type: 'string',  string: 'Model' },
        view_type: { type: 'string',  string: 'View type' },
        sequence:  { type: 'integer', string: 'Seq' },
        is_active: { type: 'boolean', string: 'Active' },
      },
      orderBy: [{ field: 'sequence', direction: 'ASC' }],
    },
  },

  // ── Mindmap ─────────────────────────────────────────────────────
  // The menus tree self-references via `parent_id`, so it lays out
  // beautifully as a radial mindmap.
  {
    id: 'uikit.menus.mindmap',
    name: 'uikit.menus.mindmap',
    model: 'menus',
    type: 'mindmap',
    is_default: false,
    definition: {
      id: 'uikit.menus.mindmap',
      name: 'uikit.menus.mindmap',
      model: 'menus',
      type: 'mindmap',
      parentField: 'parent_id',
      labelField: 'name',
      limit: 500,
    },
  },

  // ── Whiteboard ──────────────────────────────────────────────────
  // No model needed. The renderer just gives us a blank canvas.
  // Kept in the views table for symmetry so the studio + menu system
  // both handle it uniformly.
  {
    id: 'uikit.whiteboard',
    name: 'uikit.whiteboard',
    model: 'menus', // placeholder — WhiteboardView ignores this
    type: 'whiteboard',
    is_default: false,
    definition: {
      id: 'uikit.whiteboard',
      name: 'uikit.whiteboard',
      model: 'menus',
      type: 'whiteboard',
      shapes: [],
    },
  },
]

export default allViews
