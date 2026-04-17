const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://syedyahya@localhost:5432/buildlish' });

(async () => {
  try {
    // Update form view
    const res = await pool.query("SELECT id, definition FROM public.views WHERE id = 'reporttemplate.form'");
    if (res.rows.length === 0) {
      console.log('View not found');
      await pool.end();
      return;
    }
    const row = res.rows[0];
    const def = typeof row.definition === 'string' ? JSON.parse(row.definition) : row.definition;
    console.log('Current definition field widget:', def.fields?.definition?.widget || 'NONE');

    // Update definition field to have widget
    if (def.fields && def.fields.definition) {
      def.fields.definition.widget = 'report_definition';
      delete def.fields.definition.required;
    }

    // Add version field if missing
    if (def.fields && !def.fields.version) {
      def.fields.version = { type: 'integer', string: 'Version' };
    }

    // Update type selection
    if (def.fields && def.fields.type) {
      def.fields.type.selection = [['table', 'Table'], ['document', 'Document'], ['visual', 'Visual'], ['spreadsheet', 'Spreadsheet']];
    }

    await pool.query('UPDATE public.views SET definition = $1 WHERE id = $2', [JSON.stringify(def), row.id]);
    console.log('Updated form view with widget: report_definition');

    // Update list view type selection
    const listRes = await pool.query("SELECT id, definition FROM public.views WHERE id = 'reporttemplate.list'");
    if (listRes.rows.length > 0) {
      const listRow = listRes.rows[0];
      const listDef = typeof listRow.definition === 'string' ? JSON.parse(listRow.definition) : listRow.definition;
      if (listDef.fields && listDef.fields.type) {
        listDef.fields.type.selection = [['table', 'Table'], ['document', 'Document'], ['visual', 'Visual'], ['spreadsheet', 'Spreadsheet']];
        await pool.query('UPDATE public.views SET definition = $1 WHERE id = $2', [JSON.stringify(listDef), listRow.id]);
        console.log('Updated list view type selection');
      }
    }
  } catch (e) {
    console.error(e.message);
  }
  await pool.end();
})();
