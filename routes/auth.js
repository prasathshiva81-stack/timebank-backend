const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    console.log('[REGISTER] Incoming request body:', req.body);
    const { name, email, password, skills, bio } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'User already exists' });

    const passwordHash = await bcrypt.hash(password, 12);
    console.log('[REGISTER] Saving user:', { name, email });
    const user = await User.create({
      name, email, passwordHash,
      skills: skills || [],
      bio: bio || '',
      timeCredits: 5
    });
    console.log('[REGISTER] User saved:', { userId: user._id, email: user.email });

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({
      success: true,
      token,
      user: { _id: user._id, name: user.name, email: user.email, timeCredits: user.timeCredits, trustScore: user.trustScore, skills: user.skills }
    });
  } catch (err) {
    console.error('[REGISTER] Error:', err);
    if (err && err.code === 11000) {
      return res.status(400).json({ message: 'User already exists' });
    }
    return res.status(500).json({ message: 'Server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { _id: user._id, name: user.name, email: user.email, timeCredits: user.timeCredits, trustScore: user.trustScore, skills: user.skills }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
