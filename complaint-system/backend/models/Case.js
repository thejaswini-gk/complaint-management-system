// models/Case.js
const mongoose = require('mongoose');

const CaseSchema = new mongoose.Schema(
  {
    complaintText: { type: String, required: true, trim: true },
    customerName:  { type: String, default: 'Anonymous', trim: true },
    product:       { type: String, default: 'Not specified', trim: true },

    // Email-specific
    senderEmail:   { type: String, default: null },
    subject:       { type: String, default: null },
    replySent:     { type: Boolean, default: false },

    // Source
    source: { type: String, enum: ['form', 'email'], default: 'form' },

    // AI fields
    category: { type: String, enum: ['Delivery', 'Product Issue', 'Refund', 'Service', 'Other'], default: 'Other' },
    priority:  { type: String, enum: ['Low', 'Medium', 'High'], default: 'Low' },
    summary:   { type: String, default: '' },
    reply:     { type: String, default: '' },
    solution:  { type: String, default: '' },
    severity:  { type: String, enum: ['Normal', 'Critical'], default: 'Normal' },

    // Deduplication
    emailMessageId: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Case', CaseSchema);
