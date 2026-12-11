const mongoose = require('mongoose');

const blockedVisitorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phoneNumber: { type: String, required: true, trim: true, index: true },
    idProofType: { type: String, default: '', trim: true },
    idProofNumber: { type: String, required: true, trim: true },
    purpose: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true },
    originalPassNumber: { type: String, required: true, trim: true, index: true },
    blockedDateTime: { type: Date, required: true, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model('BlockedVisitor', blockedVisitorSchema);
