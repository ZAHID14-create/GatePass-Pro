const mongoose = require('mongoose');

const visitorSchema = new mongoose.Schema(
  {
    passNumber: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    phoneNumber: { type: String, required: true, trim: true, match: /^[0-9]{10}$/, index: true },
    idProofType: { type: String, required: true, trim: true },
    idProofNumber: { type: String, required: true, trim: true },
    idLastFourDigits: { type: String, default: '', trim: true },
    purpose: { type: String, required: true, trim: true },
    employeeRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    employeeId: { type: Number, default: null },
    hostEmployee: { type: String, required: true, trim: true },
    designation: { type: String, default: '', trim: true },
    department: { type: String, default: '', trim: true },
    floor: { type: String, default: '', trim: true },
    room: { type: String, default: '', trim: true },
    entryDateTime: { type: Date, required: true, default: Date.now, index: true },
    exitDateTime: { type: Date, default: null },
    status: { type: String, enum: ['INSIDE', 'EXITED'], default: 'INSIDE', index: true },
    qrToken: { type: String, required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Visitor', visitorSchema);
