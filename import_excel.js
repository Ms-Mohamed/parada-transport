const path = require('path');
const ExcelJS = require('exceljs');
const { Pool } = require('pg');
require('dotenv').config();

function getCellValue(cell) {
  if (cell && cell.result !== undefined) {
    return cell.result;
  }
  return cell;
}

async function run() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  try {
    const excelPath = path.join(__dirname, 'PARADAS TRANSPORT.xlsx');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(excelPath);
    
    const sheet = workbook.getWorksheet('Feuil1');
    if (!sheet) {
      console.log("Sheet Feuil1 not found!");
      process.exit(1);
    }
    
    let rawData = [];
    const headerRow = sheet.getRow(2);
    const headers = {};
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = cell.value;
    });
    
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 2) {
        let rowData = {};
        row.eachCell((cell, colNumber) => {
          if (headers[colNumber]) {
            rowData[headers[colNumber]] = getCellValue(cell.value);
          }
        });
        rawData.push(rowData);
      }
    });
    
    console.log('Clearing existing data from employees table...');
    await pool.query('DELETE FROM employees');

    console.log(`Inserting ${rawData.length} records...`);
    let count = 0;
    
    // We get the max ID currently (will be 0 after delete, so let's start at 1, or just let SERIAL handle it? The schema says `id SERIAL PRIMARY KEY`. Wait, the old migrate.js inserted `id` explicitly. Let's just omit id and let SERIAL do its job)
    for (const row of rawData) {
      const matricule = row["MAT"] ? String(row["MAT"]) : "";
      const nom = row["NOM & PRENOM"] || "";
      const section = row["SECTION"] || "";
      const categorie = row["catégorie"] || row["catégorie "] || "";
      const transport = row["SHIFT"] ? String(row["SHIFT"]) : ""; 
      const pointRamassage = row["Point de Ramassage"] || "";
      const updatedAt = new Date().toISOString();

      await pool.query(`
        INSERT INTO employees (matricule, nom, section, categorie, transport, pointRamassage, updatedAt)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [matricule, nom, section, categorie, transport, pointRamassage, updatedAt]);
      count++;
    }
    
    console.log(`Migration completed successfully! Inserted ${count} records.`);
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    pool.end();
  }
}
run();
