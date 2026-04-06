// server.js
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err.message);
  console.error(err.stack);
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION:', err.message);
  console.error(err.stack);
  process.exit(1);
});

require('dotenv').config();
const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');

const caseRoutes          = require('./routes/caseRoutes');
const { startEmailListener } = require('./services/emailService');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../frontend')));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/cases', caseRoutes);
app.get('/api/health', (req, res) => res.json({ status: 'OK', timestamp: new Date() }));

// ── Frontend pages ────────────────────────────────────────────────────────────
app.get('/',          (req, res) => res.sendFile(path.join(__dirname, '../frontend/index.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, '../frontend/dashboard.html')));

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Server] Error:', err.message);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI || 'mongodb://localhost:27017/complaint-system')
  .then(() => {
    console.log('[DB] MongoDB connected successfully.');

    app.listen(PORT, () => {
      console.log(`[Server] Running on http://localhost:${PORT}`);
      console.log(`[Server] Customer form   → http://localhost:${PORT}/`);
      console.log(`[Server] Agent dashboard → http://localhost:${PORT}/dashboard`);
    });

    // Start email listener ONLY if credentials are provided
    if (process.env.EMAIL && process.env.EMAIL_PASS) {
      startEmailListener(60000); // poll every 60 seconds
    } else {
      console.log('[Email] EMAIL/EMAIL_PASS not set — email listener disabled.');
      console.log('[Email] To enable: add EMAIL and EMAIL_PASS to your .env file.');
    }
  })
  .catch((err) => {
    console.error('[DB] MongoDB connection failed:', err.message);
    process.exit(1);
  });
