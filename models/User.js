const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  skills: [{ type: String, trim: true }],
  bio: { type: String, default: '' },
  availabilityHours: { type: Number, default: 10 },
  timeCredits: { type: Number, default: 5 },
  trustScore: { type: Number, default: 50, min: 0, max: 100 },
  completedTasks: { type: Number, default: 0 },
  cancelledTasks: { type: Number, default: 0 },
  totalRating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  avatar: { type: String, default: '' },
}, { timestamps: true });

userSchema.virtual('averageRating').get(function () {
  return this.ratingCount > 0 ? (this.totalRating / this.ratingCount).toFixed(1) : 0;
});

userSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('User', userSchema);
