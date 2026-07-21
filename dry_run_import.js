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
    const res = await pool.query('SELECT COUNT(*) FROM employees');
    const deleteCount = res.rows[0].count;
    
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
    
    console.log(`Will delete ${deleteCount} records.`);
    console.log(`Will insert ${rawData.length} records.`);
    console.log("\nSample of first 3 parsed records:");
    for (let i = 0; i < Math.min(3, rawData.length); i++) {
      const row = rawData[i];
      const record = {
        matricule: row["MAT"] ? String(row["MAT"]) : "",
        nom: row["NOM & PRENOM"] || "",
        section: row["SECTION"] || "",
        categorie: row["catégorie"] || row["catégorie "] || "",
        shift: row["SHIFT"], 
        pointRamassage: row["Point de Ramassage"] || ""
      };
      console.log(JSON.stringify(record, null, 2));
    }
    
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}
run();
