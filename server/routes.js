/**
 * @module routes
 * @description Express router for the Affiliate Finder API. Provides CRUD
 * operations for affiliate programs, website scanning, statistics, and export.
 */

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const { scanUrl } = require('./scraper');

const router = express.Router();

/** Path to the programs data file (configurable for Vercel /tmp) */
const DATA_FILE = process.env.DATA_FILE_PATH || path.join(__dirname, '..', 'data', 'programs.json');

// ─── Data Persistence ──────────────────────────────────────────────────────────

/**
 * Reads programs from the JSON data file.
 * Creates an empty array file if it doesn't exist.
 * @returns {Array<object>} Array of program objects
 */
function readPrograms() {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, '[]', 'utf-8');
      return [];
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[routes] Error reading programs:', err.message);
    return [];
  }
}

/**
 * Writes programs to the JSON data file atomically.
 * Creates a backup of the existing file before writing.
 * @param {Array<object>} programs - Array of program objects to persist
 */
function writePrograms(programs) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Create backup of existing file
  if (fs.existsSync(DATA_FILE)) {
    const backupPath = DATA_FILE.replace('.json', `.backup-${Date.now()}.json`);
    try {
      fs.copyFileSync(DATA_FILE, backupPath);
    } catch (err) {
      console.warn('[routes] Backup failed:', err.message);
    }

    // Clean up old backups — keep only the latest 5
    try {
      const backupDir = path.dirname(DATA_FILE);
      const backups = fs
        .readdirSync(backupDir)
        .filter((f) => f.startsWith('programs.backup-') && f.endsWith('.json'))
        .sort()
        .reverse();
      for (const old of backups.slice(5)) {
        fs.unlinkSync(path.join(backupDir, old));
      }
    } catch {
      // Non-critical — ignore cleanup failures
    }
  }

  // Atomic write: write to temp file, then rename
  const tempPath = DATA_FILE + '.tmp';
  fs.writeFileSync(tempPath, JSON.stringify(programs, null, 2), 'utf-8');
  fs.renameSync(tempPath, DATA_FILE);
}

// ─── Scoring Engine ─────────────────────────────────────────────────────────────

/**
 * Calculates a comprehensive quality score for an affiliate program.
 *
 * Weighted algorithm (total = 100):
 * - Commission Value:   25%  — Higher rates & recurring score higher
 * - Recurring Revenue:  20%  — Lifetime > 12+ months > short-term > one-time
 * - Cookie Duration:    10%  — Longer cookies score higher
 * - Conversion / EPC:   15%  — Based on EPC and conversion rate if available
 * - Brand Reputation:   10%  — From qualitySignals.brandReputation
 * - Customer LTV:       10%  — Scaled based on customerLTV value
 * - Affiliate Support:   5%  — From qualitySignals.affiliateSupport
 * - Ease of Entry:       5%  — Default 3, boosted for Direct programs
 *
 * @param {object} program - The program object to score
 * @returns {object} Score breakdown with individual components and overallScore (0-100)
 */
function calculateScores(program) {
  const scores = {};

  // 1. Commission Value (0-25)
  let commissionScore = 10; // default
  const commRate = parseFloat(program.commissionRate) || 0;
  const commType = (program.commissionType || '').toLowerCase();

  if (commType === 'recurring' || commType === 'hybrid') {
    commissionScore = Math.min(25, commRate * 0.5 + 10);
  } else if (commType === 'revenue share' || commType === 'rev-share') {
    commissionScore = Math.min(25, commRate * 0.45 + 8);
  } else {
    // One-time / CPA / per-sale
    commissionScore = Math.min(25, commRate * 0.4 + 5);
  }
  scores.commissionValue = Math.round(commissionScore * 10) / 10;

  // 2. Recurring Revenue (0-20)
  const recurringType = (program.recurringDuration || program.commissionType || '').toLowerCase();
  if (recurringType.includes('lifetime') || recurringType.includes('forever')) {
    scores.recurringRevenue = 20;
  } else if (recurringType.includes('recurring') || recurringType.includes('hybrid')) {
    const months = parseInt(program.recurringMonths) || 0;
    if (months >= 12) {
      scores.recurringRevenue = 15;
    } else if (months > 0) {
      scores.recurringRevenue = 10;
    } else {
      scores.recurringRevenue = 12; // recurring but duration unknown
    }
  } else {
    scores.recurringRevenue = 5;
  }

  // 3. Cookie Duration (0-10)
  const cookieDays = parseInt(program.cookieDuration) || 30;
  if (cookieDays >= 90) {
    scores.cookieDuration = 10;
  } else if (cookieDays >= 60) {
    scores.cookieDuration = 8;
  } else if (cookieDays >= 30) {
    scores.cookieDuration = 6;
  } else {
    scores.cookieDuration = 3;
  }

  // 4. Conversion / EPC (0-15)
  const epc = parseFloat(program.epc) || 0;
  const convRate = parseFloat(program.conversionRate) || 0;
  if (epc > 0 || convRate > 0) {
    let epcScore = Math.min(10, epc * 2);
    let convScore = Math.min(5, convRate * 0.5);
    scores.conversionEpc = Math.round((epcScore + convScore) * 10) / 10;
  } else {
    scores.conversionEpc = 7; // default when data unavailable
  }

  // 5. Brand Reputation (0-10)
  const qs = program.qualitySignals || {};
  const brandRep = parseFloat(qs.brandReputation) || 5;
  scores.brandReputation = Math.min(10, Math.round(brandRep * 1 * 10) / 10);

  // 6. Customer LTV (0-10)
  const ltv = parseFloat(program.customerLTV) || 0;
  if (ltv > 0) {
    // Scale: $0 = 0, $500 = 5, $1000+ = 10
    scores.customerLTV = Math.min(10, Math.round((ltv / 100) * 10) / 10);
  } else {
    scores.customerLTV = 3; // default when unknown
  }

  // 7. Affiliate Support (0-5)
  const affSupport = parseFloat(qs.affiliateSupport) || 5;
  scores.affiliateSupport = Math.min(5, Math.round(affSupport * 0.5 * 10) / 10);

  // 8. Ease of Entry (0-5)
  const network = (program.network || '').toLowerCase();
  scores.easeOfEntry = network === 'direct' ? 5 : 3;

  // Overall Score (0-100)
  scores.overallScore = Math.round(
    (scores.commissionValue +
      scores.recurringRevenue +
      scores.cookieDuration +
      scores.conversionEpc +
      scores.brandReputation +
      scores.customerLTV +
      scores.affiliateSupport +
      scores.easeOfEntry) *
      10
  ) / 10;

  // Clamp to 0-100
  scores.overallScore = Math.max(0, Math.min(100, scores.overallScore));

  return scores;
}

/**
 * Classifies a program into a quality tier based on its overall score.
 * @param {number} score - Overall score (0-100)
 * @returns {'S'|'A'|'B'|'C'|'D'} Tier classification
 */
function getTier(score) {
  if (score >= 80) return 'S';
  if (score >= 65) return 'A';
  if (score >= 50) return 'B';
  if (score >= 35) return 'C';
  return 'D';
}

// ─── API Routes ─────────────────────────────────────────────────────────────────

/**
 * GET /api/programs
 * Lists all programs with filtering, searching, sorting, and pagination.
 *
 * Query params:
 *   category, network, commissionType, status - Exact-match filters
 *   minScore - Minimum overallScore filter
 *   search - Full-text search across name, description, url, category
 *   sortBy - Field to sort by (default: 'overallScore')
 *   sortDir - 'asc' or 'desc' (default: 'desc')
 *   page - Page number (default: 1)
 *   limit - Results per page (default: 25)
 */
router.get('/api/programs', (req, res) => {
  try {
    let programs = readPrograms();

    // — Filtering —
    const { category, network, commissionType, status, minScore, search, sortBy, sortDir, page, limit } = req.query;

    if (category) {
      programs = programs.filter(
        (p) => (p.category || '').toLowerCase() === category.toLowerCase()
      );
    }
    if (network) {
      programs = programs.filter(
        (p) => (p.network || '').toLowerCase() === network.toLowerCase()
      );
    }
    if (commissionType) {
      programs = programs.filter(
        (p) => (p.commissionType || '').toLowerCase() === commissionType.toLowerCase()
      );
    }
    if (status) {
      programs = programs.filter(
        (p) => (p.status || '').toLowerCase() === status.toLowerCase()
      );
    }
    if (minScore) {
      const min = parseFloat(minScore);
      if (!isNaN(min)) {
        programs = programs.filter(
          (p) => (p.scores?.overallScore || 0) >= min
        );
      }
    }

    // — Search —
    if (search) {
      const q = search.toLowerCase();
      programs = programs.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.url || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
    }

    // — Sorting —
    const sortField = sortBy || 'overallScore';
    const direction = (sortDir || 'desc').toLowerCase() === 'asc' ? 1 : -1;

    programs.sort((a, b) => {
      let aVal, bVal;
      if (sortField === 'overallScore') {
        aVal = a.scores?.overallScore || 0;
        bVal = b.scores?.overallScore || 0;
      } else if (sortField === 'dateAdded' || sortField === 'lastUpdated') {
        aVal = new Date(a[sortField] || 0).getTime();
        bVal = new Date(b[sortField] || 0).getTime();
      } else if (sortField === 'commissionRate') {
        aVal = parseFloat(a.commissionRate) || 0;
        bVal = parseFloat(b.commissionRate) || 0;
      } else {
        aVal = (a[sortField] || '').toString().toLowerCase();
        bVal = (b[sortField] || '').toString().toLowerCase();
        return direction * aVal.localeCompare(bVal);
      }
      return direction * (aVal - bVal);
    });

    // — Pagination —
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 25));
    const totalItems = programs.length;
    const totalPages = Math.ceil(totalItems / limitNum);
    const startIdx = (pageNum - 1) * limitNum;
    const paginatedPrograms = programs.slice(startIdx, startIdx + limitNum);

    res.json({
      programs: paginatedPrograms,
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalItems,
        totalPages,
        hasNext: pageNum < totalPages,
        hasPrev: pageNum > 1,
      },
    });
  } catch (err) {
    console.error('[GET /api/programs] Error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve programs' });
  }
});

/**
 * GET /api/programs/:id
 * Returns a single program by its ID.
 */
router.get('/api/programs/:id', (req, res) => {
  try {
    const programs = readPrograms();
    const program = programs.find((p) => p.id === req.params.id);

    if (!program) {
      return res.status(404).json({ error: 'Program not found' });
    }

    res.json(program);
  } catch (err) {
    console.error('[GET /api/programs/:id] Error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve program' });
  }
});

/**
 * POST /api/programs
 * Creates a new affiliate program entry.
 * Generates UUID, timestamps, and calculates quality scores.
 */
router.post('/api/programs', (req, res) => {
  try {
    const programs = readPrograms();
    const now = new Date().toISOString();

    const newProgram = {
      ...req.body,
      id: uuidv4(),
      dateAdded: now,
      lastUpdated: now,
      status: req.body.status || 'active',
    };

    // Calculate and attach scores
    newProgram.scores = calculateScores(newProgram);
    newProgram.tier = getTier(newProgram.scores.overallScore);

    programs.push(newProgram);
    writePrograms(programs);

    res.status(201).json(newProgram);
  } catch (err) {
    console.error('[POST /api/programs] Error:', err.message);
    res.status(500).json({ error: 'Failed to create program' });
  }
});

/**
 * PUT /api/programs/:id
 * Updates an existing program. Recalculates scores after update.
 */
router.put('/api/programs/:id', (req, res) => {
  try {
    const programs = readPrograms();
    const idx = programs.findIndex((p) => p.id === req.params.id);

    if (idx === -1) {
      return res.status(404).json({ error: 'Program not found' });
    }

    // Merge updates, preserving id and dateAdded
    const updated = {
      ...programs[idx],
      ...req.body,
      id: programs[idx].id,
      dateAdded: programs[idx].dateAdded,
      lastUpdated: new Date().toISOString(),
    };

    // Recalculate scores
    updated.scores = calculateScores(updated);
    updated.tier = getTier(updated.scores.overallScore);

    programs[idx] = updated;
    writePrograms(programs);

    res.json(updated);
  } catch (err) {
    console.error('[PUT /api/programs/:id] Error:', err.message);
    res.status(500).json({ error: 'Failed to update program' });
  }
});

/**
 * DELETE /api/programs/:id
 * Removes a program by its ID.
 */
router.delete('/api/programs/:id', (req, res) => {
  try {
    const programs = readPrograms();
    const idx = programs.findIndex((p) => p.id === req.params.id);

    if (idx === -1) {
      return res.status(404).json({ error: 'Program not found' });
    }

    const removed = programs.splice(idx, 1)[0];
    writePrograms(programs);

    res.json({ message: 'Program deleted', program: removed });
  } catch (err) {
    console.error('[DELETE /api/programs/:id] Error:', err.message);
    res.status(500).json({ error: 'Failed to delete program' });
  }
});

/**
 * POST /api/scan
 * Scans a URL for affiliate program information using the scraper module.
 * Request body: { url: string }
 */
router.post('/api/scan', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'A valid URL is required in the request body' });
    }

    const result = await scanUrl(url);
    res.json(result);
  } catch (err) {
    console.error('[POST /api/scan] Error:', err.message);
    res.status(500).json({ error: 'Scan failed', details: err.message });
  }
});

/**
 * GET /api/stats
 * Returns aggregate dashboard statistics across all programs.
 */
router.get('/api/stats', (req, res) => {
  try {
    const programs = readPrograms();

    // Average score
    const scores = programs.map((p) => p.scores?.overallScore || 0);
    const avgScore =
      scores.length > 0
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
        : 0;

    // Programs by category
    const byCategory = {};
    programs.forEach((p) => {
      const cat = p.category || 'Uncategorized';
      byCategory[cat] = (byCategory[cat] || 0) + 1;
    });

    // Programs by network
    const byNetwork = {};
    programs.forEach((p) => {
      const net = p.network || 'Unknown';
      byNetwork[net] = (byNetwork[net] || 0) + 1;
    });

    // Programs by commission type
    const byCommissionType = {};
    programs.forEach((p) => {
      const ct = p.commissionType || 'Unknown';
      byCommissionType[ct] = (byCommissionType[ct] || 0) + 1;
    });

    // Programs by tier
    const byTier = { S: 0, A: 0, B: 0, C: 0, D: 0 };
    programs.forEach((p) => {
      const tier = p.tier || getTier(p.scores?.overallScore || 0);
      byTier[tier] = (byTier[tier] || 0) + 1;
    });

    // Top 10 programs
    const topPrograms = [...programs]
      .sort((a, b) => (b.scores?.overallScore || 0) - (a.scores?.overallScore || 0))
      .slice(0, 10)
      .map((p) => ({
        id: p.id,
        name: p.name,
        score: p.scores?.overallScore || 0,
        tier: p.tier,
        category: p.category,
        network: p.network,
      }));

    res.json({
      totalPrograms: programs.length,
      averageScore: avgScore,
      byCategory,
      byNetwork,
      byCommissionType,
      byTier,
      topPrograms,
    });
  } catch (err) {
    console.error('[GET /api/stats] Error:', err.message);
    res.status(500).json({ error: 'Failed to generate statistics' });
  }
});

/**
 * GET /api/export
 * Exports all programs as JSON (default) or CSV (?format=csv).
 */
router.get('/api/export', (req, res) => {
  try {
    const programs = readPrograms();
    const format = (req.query.format || 'json').toLowerCase();

    if (format === 'csv') {
      if (programs.length === 0) {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="programs.csv"');
        return res.send('');
      }

      // Build CSV
      const flattenProgram = (p) => ({
        id: p.id || '',
        name: p.name || '',
        url: p.url || '',
        category: p.category || '',
        network: p.network || '',
        commissionType: p.commissionType || '',
        commissionRate: p.commissionRate || '',
        cookieDuration: p.cookieDuration || '',
        epc: p.epc || '',
        conversionRate: p.conversionRate || '',
        customerLTV: p.customerLTV || '',
        status: p.status || '',
        tier: p.tier || '',
        overallScore: p.scores?.overallScore || 0,
        dateAdded: p.dateAdded || '',
        lastUpdated: p.lastUpdated || '',
        description: p.description || '',
      });

      const flat = programs.map(flattenProgram);
      const headers = Object.keys(flat[0]);
      const csvRows = [
        headers.join(','),
        ...flat.map((row) =>
          headers
            .map((h) => {
              const val = String(row[h]).replace(/"/g, '""');
              return `"${val}"`;
            })
            .join(',')
        ),
      ];

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="programs.csv"');
      return res.send(csvRows.join('\n'));
    }

    // Default: JSON
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="programs.json"');
    res.json(programs);
  } catch (err) {
    console.error('[GET /api/export] Error:', err.message);
    res.status(500).json({ error: 'Failed to export programs' });
  }
});

module.exports = router;
