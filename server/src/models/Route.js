const { Schema, model } = require('mongoose');

const whole = { validator: Number.isInteger, message: '{PATH} must be a whole number.' };

// Closure is embedded: a route has at most one current closure. History goes to reports.
const closureSchema = new Schema({
  reason: { type: String, required: true, trim: true, minlength: 10, maxlength: 200 },
  closedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }, // null = seeded closure
  closedAt: { type: Date, default: Date.now },
}, { _id: false });

const routeSchema = new Schema({
  from: { type: Schema.Types.ObjectId, ref: 'Building', required: [true, 'Choose a starting building.'] },
  to: { type: Schema.Types.ObjectId, ref: 'Building', required: [true, 'Choose a destination building.'] },
  distanceM: {
    type: Number, required: true, validate: whole,
    min: [10, 'Distance must be from 10 to 2000 metres.'], max: [2000, 'Distance must be from 10 to 2000 metres.'],
  },
  steps: { type: Number, default: 0, min: 0, max: 200, validate: whole },
  slope: { type: String, enum: { values: ['flat', 'gentle', 'steep'], message: 'Slope must be flat, gentle or steep.' }, default: 'flat' },
  hasLift: { type: Boolean, default: false },
  covered: { type: Boolean, default: false },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  closure: { type: closureSchema, default: null },
  owner: { type: Schema.Types.ObjectId, ref: 'User', default: null }, // null = seeded, admin-only edits
}, { timestamps: true });

routeSchema.index({ from: 1, to: 1 });
routeSchema.index({ status: 1 });
routeSchema.index({ owner: 1, createdAt: -1 });

const idOf = (v) => String(v && v._id ? v._id : v);
routeSchema.path('to').validate(function sameBuilding(v) {
  return !(this.from && v && idOf(this.from) === idOf(v));
}, 'Start and destination must be different.');

routeSchema.pre('validate', function closureMatchesStatus(next) {
  if (this.status === 'closed' && !this.closure) this.invalidate('closure', 'A closed route needs a reason.');
  if (this.status === 'open' && this.closure) this.closure = null;
  next();
});

module.exports = model('Route', routeSchema);
