import pkg from 'pg';
const { Pool } = pkg;
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: 'postgresql://syedyahya@localhost:5432/tedred_erp'
});

async function resetAdmin() {
  try {
    // Hash the new password
    const hashedPassword = await bcrypt.hash('admin123', 12);

    // Update admin user - reset password
    const result = await pool.query(`
      UPDATE users
      SET password = $1
      WHERE username = 'admin'
    `, [hashedPassword]);

    console.log('Admin password reset successfully!');
    console.log('Username: admin');
    console.log('Password: admin123');
    console.log('Updated rows:', result.rowCount);

  } catch (error) {
    console.error('Error resetting admin password:', error);
  } finally {
    await pool.end();
  }
}

resetAdmin();