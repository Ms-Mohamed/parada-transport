const path = require('path');
const ExcelJS = require('exceljs');
require('dotenv').config();

function getCellValue(cell) {
  if (cell && cell.result !== undefined) {
    return cell.result;
  }
  return cell;
}

async function run() {
  try {
    const excelPath = path.join(__dirname, 'PARADAS TRANSPORT.xlsx');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(excelPath);
    
    const sheet = workbook.getWorksheet('Feuil1');
    if (!sheet) {
      console.log("Sheet Feuil1 not found!");
      process.exit(1);
    }
    
    const totalRowsWithData = sheet.rowCount;
    // Row 1 is empty or title, Row 2 is header, Data starts at Row 3.
    console.log(`Total rows reported by ExcelJS: ${totalRowsWithData}`);
    
    let rawData = [];
    const headerRow = sheet.getRow(2);
    const headers = {};
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = cell.value;
    });
    
    let emptyOrSkippedRows = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 2) {
        let rowData = {};
        let hasData = false;
        row.eachCell((cell, colNumber) => {
          if (headers[colNumber]) {
            const val = getCellValue(cell.value);
            rowData[headers[colNumber]] = val;
            if (val !== null && val !== undefined && val !== '') {
              hasData = true;
            }
          }
        });
        
        if (hasData) {
          rawData.push({ rowNumber, data: rowData });
        } else {
          emptyOrSkippedRows.push(rowNumber);
        }
      }
    });
    
    console.log(`Parsed data rows: ${rawData.length}`);
    if (emptyOrSkippedRows.length > 0) {
      console.log(`Skipped completely empty rows: ${emptyOrSkippedRows.join(', ')}`);
    } else {
      console.log("No rows were skipped.");
    }
    
    const matricules = new Set();
    const duplicates = [];
    rawData.forEach(r => {
      const mat = r.data["MAT"] ? String(r.data["MAT"]).trim() : "";
      if (mat) {
        if (matricules.has(mat)) {
          duplicates.push(mat);
        } else {
          matricules.add(mat);
        }
      }
    });
    
    if (duplicates.length > 0) {
      console.log(`Duplicates found for MAT: ${duplicates.join(', ')}`);
    } else {
      console.log("No duplicate matricule values found.");
    }
    
  } catch (err) {
    console.error(err);
  }
}
run();
