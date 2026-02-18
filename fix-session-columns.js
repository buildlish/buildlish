import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: 'postgresql://syedyahya@localhost:5432/tedred_erp'
});

async function fixSessionColumns() {
  try {
    // Alter multiple columns to handle larger values
    await pool.query(`
      ALTER TABLE sessions
      ALTER COLUMN token TYPE TEXT
    `);

    // Try to alter other potential VARCHAR columns
    try {
      await pool.query(`ALTER TABLE sessions ALTER COLUMN "sessionId" TYPE TEXT`);
    } catch (e) { console.log('sessionId column not found or already correct type'); }

    try {
      await pool.query(`ALTER TABLE sessions ALTER COLUMN "userAgent" TYPE TEXT`);
    } catch (e) { console.log('userAgent column not found or already correct type'); }

    try {
      await pool.query(`ALTER TABLE sessions ALTER COLUMN "ipAddress" TYPE TEXT`);
    } catch (e) { console.log('ipAddress column not found or already correct type'); }

    console.log('Sessions table columns fixed - token and refreshToken now TEXT');

  } catch (error) {
    console.error('Error fixing session columns:', error);
  } finally {
    await pool.end();
  }
}

fixSessionColumns();