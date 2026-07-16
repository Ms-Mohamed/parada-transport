require('dotenv').config();
const express = require('express');
const path = require('path');
const os = require('os');
const ExcelJS = require('exceljs');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Use standard pg connection (works perfectly with Neon/Vercel)
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
let pool;

if (connectionString) {
  pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });
  console.log('✅ Configured Postgres Connection Pool');
} else {
  console.warn('⚠️ WARNING: Missing DATABASE_URL or POSTGRES_URL in .env');
}

// Helper functions for common constraints
const EDITABLE_FIELDS = ['adresse', 'pointRamassage', 'transport', 'telephone', 'remarques'];
const REQUIRED_FIELDS = ['adresse', 'pointRamassage', 'telephone'];

function isComplete(rec) {
  return REQUIRED_FIELDS.every((f) => rec[f] && String(rec[f]).trim() !== '');
}

// Rate limiters
const lookupLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  message: { error: 'not_found' }, // Generic message to prevent info leak
  standardHeaders: true,
  legacyHeaders: false,
});

// Admin Auth Middleware
function authenticateAdmin(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  
  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret', (err, user) => {
    if (err) return res.status(403).json({ error: 'forbidden' });
    req.admin = user;
    next();
  });
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if ((username === 'admin' || username === 'rh') && password === process.env.ADMIN_PASSWORD) {
    const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '24h' });
    res.json({ token });
  } else {
    res.status(401).json({ error: 'unauthorized' });
  }
});

app.get('/api/sections', authenticateAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT section, adresse, pointRamassage, telephone FROM employees');
    
    const bySection = {};
    for (const r of rows) {
      if (!bySection[r.section]) bySection[r.section] = { section: r.section, total: 0, remaining: 0 };
      bySection[r.section].total += 1;
      if (!isComplete({ adresse: r.adresse, pointRamassage: r.pointramassage, telephone: r.telephone })) {
        bySection[r.section].remaining += 1;
      }
    }
    const list = Object.values(bySection).sort((a, b) => a.section.localeCompare(b.section));
    res.json(list);
  } catch (err) {
    console.error('Error fetching sections:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.get('/api/employees', authenticateAdmin, async (req, res) => {
  try {
    const { section } = req.query;
    let rows;
    if (section) {
      const result = await pool.query('SELECT * FROM employees WHERE section = $1 ORDER BY id ASC', [section]);
      rows = result.rows;
    } else {
      const result = await pool.query('SELECT * FROM employees ORDER BY id ASC');
      rows = result.rows;
    }
    
    res.json(
      rows.map((r) => ({
        id: r.id,
        matricule: r.matricule,
        nom: r.nom,
        section: r.sectionraw || r.section,
        categorie: r.categorie,
        adresse: r.adresse,
        pointRamassage: r.pointramassage,
        transport: r.transport,
        telephone: r.telephone,
        remarques: r.remarques,
        complete: isComplete({ adresse: r.adresse, pointRamassage: r.pointramassage, telephone: r.telephone }),
      }))
    );
  } catch (err) {
    console.error('Error fetching employees:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.get('/api/employee/secure', lookupLimiter, async (req, res) => {
  try {
    const { nom } = req.query;
    if (!nom) return res.status(404).json({ error: 'not_found' });
    
    const nameParts = nom.trim().toUpperCase().split(/\s+/).filter(Boolean);
    if (nameParts.length === 0) return res.status(404).json({ error: 'not_found' });

    const conditions = nameParts.map((_, i) => `nom ILIKE $${i + 1}`).join(' AND ');
    const queryParams = nameParts.map(p => `%${p}%`);
    const { rows } = await pool.query(`SELECT * FROM employees WHERE ${conditions}`, queryParams);
    
    const searchWords = nameParts.sort().join(' ');
    const exactMatch = rows.find(r => (r.nom || '').toUpperCase().split(/\s+/).filter(Boolean).sort().join(' ') === searchWords);
    if (!exactMatch) return res.status(404).json({ error: 'not_found' });
    
    // Convert column names from lowercase (Postgres default) to expected camelCase
    const rec = exactMatch;
    res.json({
      ...rec,
      pointRamassage: rec.pointramassage,
      sectionRaw: rec.sectionraw,
      updatedAt: rec.updatedat
    });
  } catch (err) {
    console.error('Lookup error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.post('/api/employee/register', lookupLimiter, async (req, res) => {
  try {
    const nom = req.body.nom ? req.body.nom.trim() : '';
    if (!nom || nom.length < 3) return res.status(400).json({ error: 'invalid_name' });

    // Check if exactly same name already exists
    const searchWords = nom.toUpperCase().split(/\s+/).filter(Boolean).sort().join(' ');
    const { rows: existing } = await pool.query('SELECT * FROM employees');
    const exactMatch = existing.find(r => (r.nom || '').toUpperCase().split(/\s+/).filter(Boolean).sort().join(' ') === searchWords);
    if (exactMatch) return res.status(409).json({ error: 'already_exists' });

    // Create new
    const { rows: maxRows } = await pool.query('SELECT MAX(id) as maxid FROM employees');
    const newId = (maxRows[0].maxid || 0) + 1;
    
    const matricule = req.body.matricule ? req.body.matricule.trim() : '';
    const section = req.body.section ? req.body.section.trim() : '';
    const adresse = req.body.adresse ? req.body.adresse.trim() : '';
    const pointRamassage = req.body.pointRamassage ? req.body.pointRamassage.trim() : '';
    const telephone = req.body.telephone ? req.body.telephone.trim() : '';
    const transport = req.body.transport ? req.body.transport.trim() : '';
    const remarques = req.body.remarques ? req.body.remarques.trim() : '';
    const updatedAt = new Date().toISOString();

    await pool.query(`
      INSERT INTO employees (id, nom, matricule, section, adresse, pointRamassage, telephone, transport, remarques, updatedAt)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [newId, nom, matricule, section, adresse, pointRamassage, telephone, transport, remarques, updatedAt]);

    const newEmp = { id: newId, nom, matricule, section, adresse, pointRamassage, telephone, transport, remarques, updatedAt };
    res.json(newEmp);
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'write_failed' });
  }
});

app.put('/api/employee/secure', lookupLimiter, async (req, res) => {
  try {
    const { id, nom } = req.body;
    if (!id || !nom) return res.status(404).json({ error: 'not_found' });

    const numId = Number(id);
    const { rows } = await pool.query('SELECT * FROM employees WHERE id = $1', [numId]);
    if (rows.length === 0) return res.status(404).json({ error: 'not_found' });

    const searchWords = nom.trim().toUpperCase().split(/\s+/).filter(Boolean).sort().join(' ');
    const rowWords = (rows[0].nom || '').toUpperCase().split(/\s+/).filter(Boolean).sort().join(' ');
    if (searchWords !== rowWords) return res.status(404).json({ error: 'not_found' });

    let adresse = rows[0].adresse;
    let pointRamassage = rows[0].pointramassage;
    let transport = rows[0].transport;
    let telephone = rows[0].telephone;
    let remarques = rows[0].remarques;

    if (typeof req.body.adresse === 'string') adresse = req.body.adresse.trim();
    if (typeof req.body.pointRamassage === 'string') pointRamassage = req.body.pointRamassage.trim();
    if (typeof req.body.transport === 'string') transport = req.body.transport.trim();
    if (typeof req.body.telephone === 'string') telephone = req.body.telephone.trim();
    if (typeof req.body.remarques === 'string') remarques = req.body.remarques.trim();

    const updatedAt = new Date().toISOString();

    await pool.query(`
      UPDATE employees
      SET adresse = $1, pointRamassage = $2, transport = $3, telephone = $4, remarques = $5, updatedAt = $6
      WHERE id = $7
    `, [adresse, pointRamassage, transport, telephone, remarques, updatedAt, numId]);

    res.json({ id: numId, adresse, pointRamassage, transport, telephone, remarques, updatedAt });
  } catch (err) {
    console.error('Update error:', err);
    res.status(500).json({ error: 'write_failed' });
  }
});

app.post('/api/employee', authenticateAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT MAX(id) as maxid FROM employees');
    const maxId = rows[0].maxid || 0;
    const newId = maxId + 1;
    
    const nom = req.body.nom ? req.body.nom.trim() : 'Inconnu';
    const matricule = req.body.matricule ? req.body.matricule.trim() : '';
    const section = req.body.section ? req.body.section.trim() : '';
    const categorie = req.body.categorie ? req.body.categorie.trim() : '';
    const adresse = req.body.adresse ? req.body.adresse.trim() : '';
    const pointRamassage = req.body.pointRamassage ? req.body.pointRamassage.trim() : '';
    const transport = req.body.transport ? req.body.transport.trim() : '';
    const telephone = req.body.telephone ? req.body.telephone.trim() : '';
    const remarques = req.body.remarques ? req.body.remarques.trim() : '';
    const updatedAt = new Date().toISOString();

    await pool.query(`
      INSERT INTO employees (id, nom, matricule, section, categorie, adresse, pointRamassage, transport, telephone, remarques, updatedAt)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `, [newId, nom, matricule, section, categorie, adresse, pointRamassage, transport, telephone, remarques, updatedAt]);
    
    res.json({ id: newId, nom, matricule, section, categorie, adresse, pointRamassage, transport, telephone, remarques, updatedAt });
  } catch (err) {
    console.error('Create error:', err);
    res.status(500).json({ error: 'write_failed' });
  }
});

app.delete('/api/employee/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const numId = Number(id);
    if (!numId) return res.status(400).json({ error: 'invalid_id' });

    const result = await pool.query('DELETE FROM employees WHERE id = $1 RETURNING *', [numId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'not_found' });

    res.json({ success: true, deleted: result.rows[0] });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).json({ error: 'write_failed' });
  }
});

app.post('/api/employee/delete-batch', authenticateAdmin, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: 'invalid_ids' });

    // Ensure all ids are numbers
    const numIds = ids.map(Number).filter(id => !isNaN(id));
    if (numIds.length === 0) return res.status(400).json({ error: 'invalid_ids' });

    // Create parameterized query string like $1, $2, $3...
    const placeholders = numIds.map((_, i) => `$${i + 1}`).join(', ');
    const result = await pool.query(`DELETE FROM employees WHERE id IN (${placeholders}) RETURNING id`, numIds);

    res.json({ success: true, deletedCount: result.rowCount });
  } catch (err) {
    console.error('Batch Delete error:', err);
    res.status(500).json({ error: 'write_failed' });
  }
});

app.get('/api/export', authenticateAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM employees ORDER BY id ASC');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Transport');
    ws.addRow(['Matricule', 'Nom et Prénom', 'Section', 'Catégorie', 'Adresse', 'Point de Ramassage', 'Transport', 'Numéro de téléphone', 'Remarques']);
    ws.getRow(1).font = { bold: true };
    for (const r of rows) {
      ws.addRow([r.matricule, r.nom, r.sectionraw || r.section, r.categorie, r.adresse, r.pointramassage, r.transport, r.telephone, r.remarques]);
    }
    ws.columns.forEach((col) => { col.width = 20; });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="transport_export.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'export_failed' });
  }
});

function getLocalIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return 'localhost';
}

app.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIp();
  console.log('\n=================================================');
  console.log('  Server running!');
  console.log(`  On this computer:  http://localhost:${PORT}`);
  console.log(`  For colleagues:    http://${ip}:${PORT}`);
  console.log('  (send them the second link - same WiFi/network required)');
  console.log('=================================================\n');
});

module.exports = app;
