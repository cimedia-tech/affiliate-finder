/**
 * Vercel Serverless Function — wraps the Express API
 * Vercel's filesystem is read-only for deployed files, so we copy
 * the seed data to /tmp on cold start for read/write access.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

// ─── Data seeding for serverless ────────────────────────────
const SEED_FILE = path.join(__dirname, '..', 'data', 'programs.json');
const TMP_DATA = '/tmp/programs.json';

// On cold start, seed /tmp with bundled data if not present
if (!fs.existsSync(TMP_DATA) && fs.existsSync(SEED_FILE)) {
  fs.copyFileSync(SEED_FILE, TMP_DATA);
}

// Set env so routes.js uses /tmp path
process.env.DATA_FILE_PATH = TMP_DATA;

// ─── Express app ────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Mount routes
const routes = require('../server/routes');
app.use('/', routes);

module.exports = app;
