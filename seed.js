const { Pool } = require('pg');

async function run() {
  const pool = new Pool({
    connectionString: 'postgresql://postgres@localhost:5432/parada_transport'
  });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        matricule VARCHAR(255),
        nom VARCHAR(255) NOT NULL,
        section VARCHAR(255),
        categorie VARCHAR(255),
        adresse VARCHAR(255),
        pointRamassage VARCHAR(255),
        transport VARCHAR(255),
        telephone VARCHAR(255),
        remarques TEXT,
        sectionRaw VARCHAR(255),
        updatedAt VARCHAR(255)
      )
    `);
    await pool.query('DELETE FROM employees');
    await pool.query(
      'INSERT INTO employees (nom, matricule) VALUES ($1, $2)',
      ['EL BAKKALI FATIHA', '35']
    );
    console.log('Database seeded with test user!');
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}
run();
