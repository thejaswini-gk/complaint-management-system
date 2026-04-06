// routes/caseRoutes.js
// Express router for complaint case endpoints

const express = require('express');
const router = express.Router();
const {
  createCase,
  getAllCases,
  getCaseById,
  getCaseStats,
} = require('../controllers/caseController');

// GET  /api/cases/stats  → aggregate stats (must be before /:id route)
router.get('/stats', getCaseStats);

// POST /api/cases        → create a new case (form input)
router.post('/', createCase);

// GET  /api/cases        → fetch all cases (with optional query filters)
router.get('/', getAllCases);

// GET  /api/cases/:id    → fetch single case
router.get('/:id', getCaseById);

module.exports = router;
