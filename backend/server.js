const cors = require('cors');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { v4: uuidv4 } = require('uuid');

const PORT = Number(process.env.PORT) || 3001;
const API_KEY = String(process.env.BLINDREADER_API_KEY || process.env.API_KEY || '');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'scans.json');

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

function readScans() {
  ensureDb();
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeScans(scans) {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(scans, null, 2), 'utf8');
}

function tesseractLangFromHint(languageHint) {
  if (typeof languageHint !== 'string') return 'eng';
  const hint = languageHint.toLowerCase();
  if (hint.startsWith('fr')) return 'fra';
  if (hint.startsWith('en')) return 'eng';
  if (hint.startsWith('es')) return 'spa';
  if (hint.startsWith('de')) return 'deu';
  if (hint.startsWith('ar')) return 'ara';
  return 'eng';
}

const app = express();

app.use(cors());
app.use(express.json({ limit: '20mb' }));

app.use((req, res, next) => {
  if (!API_KEY) {
    next();
    return;
  }

  if (req.method === 'OPTIONS' || req.path === '/health') {
    next();
    return;
  }

  const provided = String(req.get('x-api-key') || '');
  if (provided !== API_KEY) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  next();
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/ocr', async (req, res) => {
  const payload = req.body ?? {};
  const imageBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64 : '';
  const languageHint = typeof payload.languageHint === 'string' ? payload.languageHint : '';

  if (!imageBase64) {
    res.status(400).json({ error: 'imageBase64 is required' });
    return;
  }

  try {
    const workerPath = path.join(__dirname, 'ocrWorker.js');
    const child = spawn(process.execPath, [workerPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    child.stdin.on('error', (err) => {
      // Ignore EPIPE and EOF errors (client disconnected)
      if (err.code !== 'EPIPE' && err.code !== 'EOF') {
        console.error('Child stdin error:', err);
      }
    });

    child.stdin.write(JSON.stringify({ imageBase64, languageHint }));
    child.stdin.end();

    const exitCode = await new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', resolve);
    });

    const line = stdout.trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] || '';
    let parsed = null;
    if (line) {
      try {
        parsed = JSON.parse(line);
      } catch {
        parsed = null;
      }
    }

    if (exitCode === 0 && parsed && typeof parsed === 'object') {
      res.json(parsed);
      return;
    }

    const message =
      (parsed && typeof parsed.message === 'string' && parsed.message) ||
      (stderr ? stderr.slice(0, 400) : '') ||
      'OCR failed';

    if (typeof message === 'string' && message.toLowerCase().includes('cannot find module')) {
      res.status(503).json({ error: 'OCR unavailable', message: 'tesseract.js is not available. Run `npm install` in backend/.' });
      return;
    }

    res.status(500).json({ error: 'OCR failed', message });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    res.status(500).json({ error: 'OCR failed', message });
  }
});

app.post('/recognize-object', async (req, res) => {
  const payload = req.body ?? {};
  const imageBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64 : '';

  if (!imageBase64) {
    res.status(400).json({ error: 'imageBase64 is required' });
    return;
  }

  // Use COCO-SSD for object detection
  try {
    const workerPath = path.join(__dirname, 'objectRecognitionWorker.js');
    const child = spawn(process.execPath, [workerPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    child.stdin.on('error', (err) => {
      // Ignore EPIPE and EOF errors (client disconnected)
      if (err.code !== 'EPIPE' && err.code !== 'EOF') {
        console.error('Child stdin error:', err);
      }
    });

    child.stdin.write(JSON.stringify({ imageBase64 }));
    child.stdin.end();

    const exitCode = await new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', resolve);
    });

    const line = stdout.trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] || '';
    let parsed = null;
    if (line) {
      try {
        parsed = JSON.parse(line);
      } catch {
        parsed = null;
      }
    }

    if (exitCode === 0 && parsed && typeof parsed === 'object') {
      res.json(parsed);
      return;
    }

    const message =
      (parsed && typeof parsed.message === 'string' && parsed.message) ||
      (stderr ? stderr.slice(0, 400) : '') ||
      'Recognition failed';

    if (typeof message === 'string' && message.toLowerCase().includes('cannot find module')) {
      res.status(503).json({ error: 'Recognition unavailable', message: 'TensorFlow.js is not available. Run `npm install` in backend/.' });
      return;
    }

    res.status(500).json({ error: 'Recognition failed', message });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    res.status(500).json({ error: 'Recognition failed', message });
  }
});

app.get('/scans', (_req, res) => {
  const scans = readScans().sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  res.json(scans);
});

app.get('/scans/:id', (req, res) => {
  const scans = readScans();
  const scan = scans.find((s) => s.id === req.params.id);
  if (!scan) {
    res.status(404).json({ error: 'Not found' });
    return;
  }

  res.json(scan);
});

app.post('/scans', (req, res) => {
  const payload = req.body ?? {};

  // Support both old (text) and new (objects) format for backwards compatibility
  const objects = Array.isArray(payload.objects) ? payload.objects : [];
  const primaryObject = typeof payload.primaryObject === 'string' ? payload.primaryObject : '';
  const description = typeof payload.description === 'string' ? payload.description : '';
  const text = typeof payload.text === 'string' ? payload.text : ''; // Legacy support
  const rawText = typeof payload.rawText === 'string' ? payload.rawText : ''; // Legacy support
  const blocks = Array.isArray(payload.blocks) ? payload.blocks : []; // Legacy support
  const createdAt = typeof payload.createdAt === 'number' ? payload.createdAt : Date.now();

  const scan = {
    id: uuidv4(),
    objects,
    primaryObject,
    description,
    text,
    rawText,
    blocks,
    createdAt,
  };

  const scans = readScans();
  scans.push(scan);
  writeScans(scans);

  res.status(201).json(scan);
});

app.delete('/scans/:id', (req, res) => {
  const scans = readScans();
  const next = scans.filter((s) => s.id !== req.params.id);
  if (next.length === scans.length) {
    res.status(404).json({ error: 'Not found' });
    return;
  }

  writeScans(next);
  res.status(204).end();
});

app.delete('/scans', (_req, res) => {
  writeScans([]);
  res.status(204).end();
});

app.listen(PORT, '0.0.0.0', () => {
  process.stdout.write(`BlindReader backend listening on http://0.0.0.0:${PORT}\n`);
  process.stdout.write(`Local access: http://localhost:${PORT}\n`);
  process.stdout.write(`From phone/network: Use your computer's IP address (run 'ipconfig' to find it)\n`);
});
