const mongoose = require('mongoose');

const serviceRequestSchema = new mongoose.Schema({
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  durationHours: { type: Number, required: true, min: 0.5, max: 8 },
  category: {
    type: String,
    required: true,
    enum: ['teaching', 'tech', 'delivery', 'cooking', 'gardening', 'fitness', 'creative', 'caregiving', 'other']
  },
  status: {
    type: String,
    enum: ['open', 'accepted', 'completed', 'cancelled'],
    default: 'open'
  },
  acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  isFlagged: { type: Boolean, default: false },
  flagReason: { type: String, default: '' },
  rating: { type: Number, default: null },
  review: { type: String, default: '' },
}, { timestamps: true });

serviceRequestSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('ServiceRequest', serviceRequestSchema);
