const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: [true, 'Name is required.'], trim: true, minlength: 2, maxlength: 60 },
  email: {
    type: String, required: [true, 'Email is required.'], unique: true, lowercase: true, trim: true,
    maxlength: 254, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
  },
  passwordHash: { type: String, required: true, select: false }, // bcrypt hash, never returned
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, {
  timestamps: true,
  toJSON: { transform: (doc, ret) => ({ id: String(ret._id), name: ret.name, email: ret.email, role: ret.role }) },
});

module.exports = model('User', userSchema);
