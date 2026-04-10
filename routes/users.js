const express = require('express');
const User = require('../models/User');
const ServiceRequest = require('../models/ServiceRequest');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-passwordHash');
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/me', auth, async (req, res) => {
  try {
    const { name, bio, skills, availabilityHours } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, bio, skills, availabilityHours },
      { new: true, select: '-passwordHash' }
    );
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash -email');
    if (!user) return res.status(404).json({ error: 'User not found' });
    const completedRequests = await ServiceRequest.find({ postedBy: user._id, status: 'completed' }).limit(5).sort('-updatedAt');
    res.json({ user, completedRequests });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
