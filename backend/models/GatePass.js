const mongoose = require('mongoose');

const gatePassSchema = new mongoose.Schema(
  {
    passNumber: { type: String, required: true, unique: true, trim: true, index: true },
    visitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Visitor', required: true, index: true },
    qrToken: { type: String, required: true },
    issuedAt: { type: Date, required: true, default: Date.now },
    validFrom: { type: Date, required: true, default: Date.now },
    validUntil: { type: Date, required: true },
    status: { type: String, enum: ['INSIDE', 'EXITED'], default: 'INSIDE' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('GatePass', gatePassSchema);
