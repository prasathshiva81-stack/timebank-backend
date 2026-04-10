const User = require('../models/User');
const ServiceRequest = require('../models/ServiceRequest');

const calculateTrustScore = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) return;

    const total = user.completedTasks + user.cancelledTasks;
    const completionRate = total > 0 ? user.completedTasks / total : 1;
    const avgRating = user.ratingCount > 0 ? user.totalRating / user.ratingCount : 3;
    const normalizedRating = (avgRating - 1) / 4; // normalize 1-5 to 0-1
    const cancellationRate = total > 0 ? user.cancelledTasks / total : 0;

    const score = Math.round(
      completionRate * 40 +
      normalizedRating * 35 +
      (1 - cancellationRate) * 25
    );

    user.trustScore = Math.min(100, Math.max(0, score));
    await user.save();
    return user.trustScore;
  } catch (err) {
    console.error('Trust score error:', err);
  }
};

module.exports = { calculateTrustScore };
