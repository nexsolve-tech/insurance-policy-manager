require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { PDFParse } = require('pdf-parse');
const { extractPolicyData } = require('./master_extractor');

const app = express();
const PORT = process.env.PORT || 3000;
const GOOGLE_SHEET_URL = process.env.GOOGLE_SHEET_WEB_APP_URL;

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Set up Multer for PDF file uploads
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_()]/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are supported!'), false);
    }
  }
});

// Cache for Google Sheet policies
let cachedPolicies = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 15000; // 15 seconds

async function fetchFromGoogleSheet() {
  const now = Date.now();
  if (cachedPolicies && now - lastCacheTime < CACHE_TTL_MS) {
    return cachedPolicies;
  }
  const response = await fetch(GOOGLE_SHEET_URL, { redirect: 'follow' });
  const data = await response.json();
  cachedPolicies = data;
  lastCacheTime = now;
  return data;
}

// -----------------------------------------------------------------------------
// AUTH ENDPOINTS
// -----------------------------------------------------------------------------
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password required' });
  }

  // Pre-configured users / roles
  const users = [
    { email: 'admin@autosure.com', password: 'admin123', name: 'System Administrator', role: 'Admin' },
    { email: 'mehul@mirgroup.com', password: 'password123', name: 'Mehul (Manager)', role: 'Admin' },
    { email: 'agent@autosure.com', password: 'agent123', name: 'Calling Agent 1', role: 'Agent' },
    { email: 'viewer@autosure.com', password: 'viewer123', name: 'Auditor / Viewer', role: 'Viewer' }
  ];

  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
  if (user) {
    const token = Buffer.from(`${user.email}:${Date.now()}`).toString('base64');
    return res.json({
      success: true,
      token,
      user: { email: user.email, name: user.name, role: user.role }
    });
  }

  return res.status(401).json({ success: false, message: 'Invalid email or password' });
});

// -----------------------------------------------------------------------------
// POLICIES CRUD ENDPOINTS
// -----------------------------------------------------------------------------
app.get('/api/policies', async (req, res) => {
  try {
    const policies = await fetchFromGoogleSheet();
    res.json({ success: true, count: policies.length, policies });
  } catch (err) {
    console.error('Error fetching policies:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST new policy or array of policies
app.post('/api/policies', async (req, res) => {
  try {
    const payload = req.body;
    const response = await fetch(GOOGLE_SHEET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    });
    const result = await response.json();
    cachedPolicies = null; // Invalidate cache
    res.json(result);
  } catch (err) {
    console.error('Error adding policy:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT update existing policy by Policy_ID
app.put('/api/policies/:id', async (req, res) => {
  try {
    const policyId = req.params.id;
    const updateData = { ...req.body, Policy_ID: policyId };

    const response = await fetch(GOOGLE_SHEET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update',
        policy: updateData
      }),
      redirect: 'follow'
    });

    const result = await response.json();
    cachedPolicies = null; // Invalidate cache
    res.json(result);
  } catch (err) {
    console.error('Error updating policy:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE policy by Policy_ID
app.delete('/api/policies/:id', async (req, res) => {
  try {
    const policyId = req.params.id;
    const response = await fetch(GOOGLE_SHEET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete',
        policyId
      }),
      redirect: 'follow'
    });

    const result = await response.json();
    cachedPolicies = null; // Invalidate cache
    res.json(result);
  } catch (err) {
    console.error('Error deleting policy:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// -----------------------------------------------------------------------------
// PDF UPLOAD & AUTOMATIC EXTRACTION
// -----------------------------------------------------------------------------
app.post('/api/upload', upload.array('files', 15), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No PDF files uploaded' });
    }

    const extractedResults = [];

    for (const file of req.files) {
      try {
        const fileBuffer = fs.readFileSync(file.path);
        const parser = new PDFParse({ data: fileBuffer });
        const textResult = await parser.getText();
        const extracted = extractPolicyData(textResult.text, file.originalname);
        
        extracted.Policy_ID = `POL-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`;
        extracted.file = file.originalname;
        extracted.server_filepath = file.path;
        extractedResults.push(extracted);
      } catch (parseErr) {
        extractedResults.push({
          file: file.originalname,
          error: `Failed to extract: ${parseErr.message}`
        });
      }
    }

    res.json({
      success: true,
      count: extractedResults.length,
      results: extractedResults
    });
  } catch (err) {
    console.error('Upload error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// -----------------------------------------------------------------------------
// STATS / METRICS ENDPOINT
// -----------------------------------------------------------------------------
app.get('/api/stats', async (req, res) => {
  try {
    const policies = await fetchFromGoogleSheet();
    const today = new Date();
    
    let expired = 0;
    let due7d = 0;
    let due15d = 0;
    let due30d = 0;
    let due60d = 0;
    let totalGrossPremium = 0;

    for (const p of policies) {
      const prem = parseFloat(p.Premium) || 0;
      totalGrossPremium += prem;

      if (p.Policy_End_Date) {
        const end = new Date(p.Policy_End_Date);
        if (!isNaN(end.getTime())) {
          const diffDays = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
          if (diffDays < 0) expired++;
          else if (diffDays <= 7) due7d++;
          else if (diffDays <= 15) due15d++;
          else if (diffDays <= 30) due30d++;
          else if (diffDays <= 60) due60d++;
        }
      }
    }

    res.json({
      total: policies.length,
      expired,
      due7d,
      due15d,
      due30d,
      due60d,
      totalGrossPremium: Math.round(totalGrossPremium * 100) / 100
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Serve frontend for all client routes (SPA fallback)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`AutoSure Policy Manager running at http://localhost:${PORT}`);
});
