const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, default: 'Security Administrator', trim: true },
    role: { type: String, enum: ['ADMIN'], default: 'ADMIN' },
    active: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null }
  },
  { timestamps: true }
);

adminSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    return ret;
  }
});

module.exports = mongoose.model('Admin', adminSchema);
