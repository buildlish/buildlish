const { Client } = require('pg');

async function fixSessionTokens() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'syedyahya',
    password: '',
    database: 'tedred_erp'
  });

  try {
    await client.connect();

    // Alter the columns to TEXT type
    console.log('Updating token column to TEXT...');
    await client.query(`ALTER TABLE sessions ALTER COLUMN token TYPE TEXT`);

    console.log('Updating refreshtoken column to TEXT...');
    await client.query(`ALTER TABLE sessions ALTER COLUMN refreshtoken TYPE TEXT`);

    console.log('Session token columns updated successfully!');

  } catch (error) {
    console.error('Error updating session tokens:', error);
  } finally {
    await client.end();
  }
}

fixSessionTokens();