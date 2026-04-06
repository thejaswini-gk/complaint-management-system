// controllers/caseController.js
// Handles HTTP request logic for complaint cases

const Case = require('../models/Case');
const { analyzeComplaint } = require('../services/aiService');

/**
 * POST /api/cases
 * Creates a new complaint case from form submission.
 * Runs AI analysis before saving.
 */
async function createCase(req, res) {
  try {
    const { complaintText, customerName, product } = req.body;

    // Validate required field
    if (!complaintText || !complaintText.trim()) {
      return res.status(400).json({
        success: false,
        message: 'complaintText is required.',
      });
    }

    console.log(`[Controller] New form complaint received (${complaintText.length} chars)`);

    // Run AI analysis
    const aiResult = await analyzeComplaint(complaintText.trim());

    // Build and persist case
    const newCase = new Case({
      complaintText: complaintText.trim(),
      customerName: customerName?.trim() || 'Anonymous',
      product: product?.trim() || 'Not specified',
      source: 'form',
      ...aiResult,
    });

    await newCase.save();

    console.log(`[Controller] Case saved (ID: ${newCase._id}, Severity: ${newCase.severity})`);

    return res.status(201).json({
      success: true,
      message: 'Case created successfully.',
      case: newCase,
    });
  } catch (error) {
    console.error('[Controller] createCase error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while creating case.',
      error: error.message,
    });
  }
}

/**
 * GET /api/cases
 * Returns all cases sorted by newest first.
 * Supports optional query filters: ?severity=Critical&priority=High&source=email
 */
async function getAllCases(req, res) {
  try {
    const filter = {};

    if (req.query.severity) filter.severity = req.query.severity;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.source) filter.source = req.query.source;
    if (req.query.category) filter.category = req.query.category;

    const cases = await Case.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      total: cases.length,
      cases,
    });
  } catch (error) {
    console.error('[Controller] getAllCases error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching cases.',
      error: error.message,
    });
  }
}

/**
 * GET /api/cases/:id
 * Returns a single case by MongoDB ID.
 */
async function getCaseById(req, res) {
  try {
    const found = await Case.findById(req.params.id);
    if (!found) {
      return res.status(404).json({ success: false, message: 'Case not found.' });
    }
    return res.status(200).json({ success: true, case: found });
  } catch (error) {
    console.error('[Controller] getCaseById error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error.', error: error.message });
  }
}

/**
 * GET /api/cases/stats
 * Returns aggregate statistics for the dashboard.
 */
async function getCaseStats(req, res) {
  try {
    const [total, critical, high, byCategory] = await Promise.all([
      Case.countDocuments(),
      Case.countDocuments({ severity: 'Critical' }),
      Case.countDocuments({ priority: 'High' }),
      Case.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      stats: { total, critical, high, byCategory },
    });
  } catch (error) {
    console.error('[Controller] getCaseStats error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error.', error: error.message });
  }
}

module.exports = { createCase, getAllCases, getCaseById, getCaseStats };
