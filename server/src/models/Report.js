const { Schema, model } = require('mongoose');

// Audit log of every close / reopen action (was the reports table in Assignment 2).
const reportSchema = new Schema({
  route: { type: Schema.Types.ObjectId, ref: 'Route', required: true, index: true },
  action: { type: String, enum: ['close', 'reopen'], required: true },
  reason: { type: String, trim: true, maxlength: 200, default: '' },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: { createdAt: true, updatedAt: false } });

reportSchema.index({ createdAt: -1 });

module.exports = model('Report', reportSchema);
