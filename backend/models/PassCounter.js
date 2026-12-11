const mongoose = require('mongoose');

const passCounterSchema = new mongoose.Schema(
  {
    purpose: { type: String, required: true, unique: true, trim: true },
    prefix: { type: String, required: true, maxlength: 1, trim: true },
    lastNumber: { type: Number, required: true, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PassCounter', passCounterSchema);
