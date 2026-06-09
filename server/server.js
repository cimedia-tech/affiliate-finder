/**
 * @module server
 * @description Express server entry point for the Affiliate Finder application.
 * Serves static frontend files and mounts the API routes.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ──────────────────────────────────────────────────────────────────

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Static Files ───────────────────────────────────────────────────────────────

// Serve the frontend from the project root (index.html, css/, js/)
const staticRoot = path.join(__dirname, '..');
app.use(express.static(staticRoot));

// ─── API Routes ─────────────────────────────────────────────────────────────────

app.use('/', routes);

// ─── Fallback ───────────────────────────────────────────────────────────────────

// SPA fallback: serve index.html for any unmatched GET requests
app.get('*', (req, res) => {
  const indexPath = path.join(staticRoot, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).json({ error: 'Not found' });
    }
  });
});

// ─── Start Server ───────────────────────────────────────────────────────────────

const server = app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════╗
  ║   Affiliate Finder Server                    ║
  ║   Running at: http://localhost:${PORT}          ║
  ║   Press Ctrl+C to stop                       ║
  ╚══════════════════════════════════════════════╝
  `);
});

// ─── Graceful Shutdown ──────────────────────────────────────────────────────────

/**
 * Handles graceful server shutdown on termination signals.
 * @param {string} signal - The signal that triggered shutdown
 */
function gracefulShutdown(signal) {
  console.log(`\n[server] Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('[server] HTTP server closed.');
    process.exit(0);
  });

  // Force shutdown after 10 seconds if connections don't close
  setTimeout(() => {
    console.error('[server] Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

module.exports = app;
