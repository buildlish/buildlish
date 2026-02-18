import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: 'postgresql://syedyahya@localhost:5432/tedred_erp'
});

async function fixSessionsTable() {
  try {
    // Add missing columns (using snake_case as expected by BaseModel)
    await pool.query(`
      ALTER TABLE sessions
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD COLUMN IF NOT EXISTS location JSONB,
      ADD COLUMN IF NOT EXISTS lastactivityat TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      ADD COLUMN IF NOT EXISTS created_by UUID,
      ADD COLUMN IF NOT EXISTS updated_by UUID
    `);

    console.log('Sessions table fixed - location and lastActivityAt columns added');

  } catch (error) {
    console.error('Error fixing sessions table:', error);
  } finally {
    await pool.end();
  }
}

fixSessionsTable();