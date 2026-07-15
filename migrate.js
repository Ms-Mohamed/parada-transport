require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data', 'data.json');

async function run() {
  if (!process.argv.includes('--confirm-wipe')) {
    console.error('\n⚠️  WARNING: This script will WIPE all existing data.');
    console.error('To proceed, you must pass the --confirm-wipe flag:');
    console.error('  node migrate.js --confirm-wipe\n');
    process.exit(1);
  }

  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;

  if (!connectionString) {
    console.error('ERROR: Missing DATABASE_URL or POSTGRES_URL in .env file');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  try {
    console.log('Connecting to Postgres (Neon/Vercel)...');

    console.log('Creating table if it does not exist...');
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

    console.log('Clearing existing data for fresh migration...');
    await pool.query('DELETE FROM employees');

    const rawData = fs.readFileSync(DATA_FILE, 'utf-8');
    const records = JSON.parse(rawData);

    console.log(`Found ${records.length} records. Migrating to Postgres...`);
    
    // Insert one by one
    let count = 0;
    for (const rec of records) {
      await pool.query(`
        INSERT INTO employees (id, matricule, nom, section, categorie, adresse, pointRamassage, transport, telephone, remarques, sectionRaw, updatedAt)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      `, [
        rec.id, rec.matricule || '', rec.nom || '', rec.section || '', 
        rec.categorie || '', rec.adresse || '', rec.pointRamassage || '', 
        rec.transport || '', rec.telephone || '', rec.remarques || '', 
        rec.sectionRaw || '', rec.updatedAt || new Date().toISOString()
      ]);
      count++;
    }
    
    console.log(`Migration completed successfully! Inserted ${count} records.`);
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

run();
