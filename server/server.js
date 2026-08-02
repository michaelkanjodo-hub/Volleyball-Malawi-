/* Volleyball Malawi fundraising backend
 * Express API with JSON-file persistence.
 * Collections: teams, fixtures, chat, gallery, donations
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

const COLLECTIONS = ['teams', 'fixtures', 'chat', 'gallery', 'donations'];

function loadDb() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    const empty = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
    return empty;
  }
}

let db = loadDb();
let writeQueued = false;
function saveDb() {
  if (writeQueued) return;
  writeQueued = true;
  setTimeout(() => {
    writeQueued = false;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DATA_FILE);
  }, 50);
}

const app = express();
app.use(express.json({ limit: '10mb' }));

// CORS (frontend may be served from another origin, e.g. GitHub Pages)
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const uid = () => crypto.randomBytes(8).toString('hex');

const validators = {
  teams: (b) => typeof b.name === 'string' && b.name.trim().length > 0,
  fixtures: (b) => b.homeId && typeof b.away === 'string' && b.away.trim().length > 0,
  chat: (b) => typeof b.text === 'string' && b.text.trim().length > 0,
  gallery: (b) => typeof b.caption === 'string' && b.caption.trim().length > 0,
  donations: (b) => Number(b.amount) > 0 && b.teamId,
};

for (const col of COLLECTIONS) {
  app.get(`/api/${col}`, (req, res) => {
    const since = Number(req.query.since) || 0;
    const items = since ? db[col].filter((i) => i.created > since) : db[col];
    res.json(items);
  });

  app.post(`/api/${col}`, (req, res) => {
    const body = req.body || {};
    if (!validators[col](body)) {
      return res.status(400).json({ error: `Invalid ${col} payload` });
    }
    const item = { ...body, id: body.id || uid(), created: body.created || Date.now() };
    db[col].push(item);
    saveDb();
    res.status(201).json(item);
  });

  app.delete(`/api/${col}/:id`, (req, res) => {
    const before = db[col].length;
    db[col] = db[col].filter((i) => i.id !== req.params.id);
    if (db[col].length === before) return res.status(404).json({ error: 'Not found' });
    saveDb();
    res.json({ ok: true });
  });

  // Update an item (e.g. gallery comments, fixture results)
  app.put(`/api/${col}/:id`, (req, res) => {
    const item = db[col].find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found' });
    const { id, created, ...rest } = req.body || {};
    Object.assign(item, rest);
    saveDb();
    res.json(item);
  });
}

// Aggregate stats: totals + per-team donation leaderboard
app.get('/api/stats', (req, res) => {
  const totals = {};
  for (const d of db.donations) {
    totals[d.teamId] = (totals[d.teamId] || 0) + Number(d.amount);
  }
  const leaderboard = Object.entries(totals)
    .map(([teamId, amt]) => ({
      teamId,
      name:
        teamId === '__general__'
          ? 'General Fund'
          : (db.teams.find((t) => t.id === teamId) || {}).name || 'Unknown team',
      amt,
    }))
    .sort((a, b) => b.amt - a.amt);
  res.json({
    teams: db.teams.length,
    fixtures: db.fixtures.length,
    messages: db.chat.length,
    donationsTotal: db.donations.reduce((s, d) => s + Number(d.amount), 0),
    donationsCount: db.donations.length,
    leaderboard,
  });
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Serve the site itself from the repo root
app.get('/', (req, res) => res.sendFile(path.join(__dirname, '..', 'volleyball-malawi.html')));
app.use(express.static(path.join(__dirname, '..')));

app.listen(PORT, () => console.log(`Volleyball Malawi API listening on :${PORT}`));
