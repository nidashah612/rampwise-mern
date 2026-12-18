const { Schema, model } = require('mongoose');

const buildingSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true, minlength: 2, maxlength: 60 },
}, {
  timestamps: true,
  toJSON: { transform: (doc, ret) => ({ id: String(ret._id), name: ret.name }) },
});

module.exports = model('Building', buildingSchema);
