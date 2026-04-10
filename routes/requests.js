const express = require('express');
const ServiceRequest = require('../models/ServiceRequest');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Chat = require('../models/Chat');
const auth = require('../middleware/auth');
const { calculateTrustScore } = require('../utils/trustScore');
const axios = require('axios');

const router = express.Router();

// Get all open requests
router.get('/', async (req, res) => {
  try {
    const { category, search, sortBy = 'newest', page = 1, limit = 12 } = req.query;
    const query = { status: 'open', isFlagged: false };
    if (category && category !== 'all') query.category = category;
    if (search) query.$text = { $search: search };

    const sort = sortBy === 'shortest' ? { durationHours: 1 } : { createdAt: -1 };
    const skip = (page - 1) * limit;

    const requests = await ServiceRequest.find(query)
      .populate('postedBy', 'name trustScore skills avatar ratingCount totalRating')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit));

    const total = await ServiceRequest.countDocuments(query);
    res.json({ requests, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single request
router.get('/:id', async (req, res) => {
  try {
    const request = await ServiceRequest.findById(req.params.id)
      .populate('postedBy', 'name trustScore skills bio avatar ratingCount totalRating')
      .populate('acceptedBy', 'name trustScore avatar');
    if (!request) return res.status(404).json({ error: 'Request not found' });
    res.json(request);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get my requests
router.get('/my/posted', auth, async (req, res) => {
  try {
    const requests = await ServiceRequest.find({ postedBy: req.user._id })
      .populate('acceptedBy', 'name trustScore avatar')
      .sort('-createdAt');
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get requests I'm helping with
router.get('/my/helping', auth, async (req, res) => {
  try {
    const requests = await ServiceRequest.find({ acceptedBy: req.user._id })
      .populate('postedBy', 'name trustScore avatar')
      .sort('-createdAt');
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Post new request
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, durationHours, category } = req.body;
    if (!title || !description || !durationHours || !category)
      return res.status(400).json({ error: 'All fields are required' });

    if (req.user.timeCredits < durationHours)
      return res.status(400).json({ error: 'Insufficient time credits' });

    // ML fraud check
    let isFlagged = false;
    let flagReason = '';
    try {
      const mlRes = await axios.post(`${process.env.ML_SERVICE_URL}/detect`, {
        title, description,
        userAccountAgeDays: Math.floor((Date.now() - req.user.createdAt) / 86400000),
        userCompletedTasks: req.user.completedTasks,
        userTrustScore: req.user.trustScore
      }, { timeout: 3000 });
      if (mlRes.data.isFake && mlRes.data.confidence > 0.8) {
        isFlagged = true;
        flagReason = 'ML flagged as suspicious';
      }
    } catch (mlErr) {
      // ML service down — proceed anyway
    }

    const request = await ServiceRequest.create({
      postedBy: req.user._id,
      title, description, durationHours, category,
      isFlagged, flagReason
    });

    if (isFlagged) return res.status(400).json({ error: 'Your request was flagged as suspicious. Please try rephrasing.' });

    await request.populate('postedBy', 'name trustScore avatar');
    res.status(201).json(request);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Accept a request
router.post('/:id/accept', auth, async (req, res) => {
  try {
    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'open') return res.status(400).json({ error: 'Request is no longer open' });
    if (request.postedBy.toString() === req.user._id.toString())
      return res.status(400).json({ error: 'Cannot accept your own request' });

    request.status = 'accepted';
    request.acceptedBy = req.user._id;
    await request.save();
    await Chat.findOneAndUpdate(
      { roomId: request._id.toString() },
      {
        roomId: request._id.toString(),
        requestId: request._id,
        participants: [request.postedBy, req.user._id],
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await request.populate('postedBy acceptedBy', 'name trustScore avatar');
    res.json(request);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Complete a request + transfer credits
router.post('/:id/complete', auth, async (req, res) => {
  const session = await ServiceRequest.startSession();
  session.startTransaction();
  try {
    const request = await ServiceRequest.findById(req.params.id).session(session);
    if (!request) throw new Error('Request not found');
    if (request.status !== 'accepted') throw new Error('Request is not in accepted state');
    if (request.acceptedBy.toString() !== req.user._id.toString())
      throw new Error('Only the helper can mark this complete');

    const requester = await User.findById(request.postedBy).session(session);
    const helper = await User.findById(request.acceptedBy).session(session);

    if (requester.timeCredits < request.durationHours) throw new Error('Requester has insufficient credits');

    requester.timeCredits -= request.durationHours;
    requester.completedTasks += 1;
    helper.timeCredits += request.durationHours;
    helper.completedTasks += 1;

    await requester.save({ session });
    await helper.save({ session });

    await Transaction.create([{
      fromUser: requester._id,
      toUser: helper._id,
      credits: request.durationHours,
      requestId: request._id,
      type: 'payment'
    }], { session });

    request.status = 'completed';
    await request.save({ session });
    await session.commitTransaction();

    await calculateTrustScore(helper._id);
    await calculateTrustScore(requester._id);

    res.json({ message: 'Task completed!', creditsTransferred: request.durationHours });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).json({ error: err.message });
  } finally {
    session.endSession();
  }
});

// Rate a completed request
router.post('/:id/rate', auth, async (req, res) => {
  try {
    const { rating, review } = req.body;
    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'completed') return res.status(400).json({ error: 'Can only rate completed requests' });
    if (request.postedBy.toString() !== req.user._id.toString())
      return res.status(403).json({ error: 'Only the requester can rate' });
    if (request.rating) return res.status(400).json({ error: 'Already rated' });

    request.rating = rating;
    request.review = review || '';
    await request.save();

    const helper = await User.findById(request.acceptedBy);
    helper.totalRating += rating;
    helper.ratingCount += 1;
    await helper.save();
    await calculateTrustScore(helper._id);

    res.json({ message: 'Rating submitted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cancel request
router.post('/:id/cancel', auth, async (req, res) => {
  try {
    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Not found' });
    if (request.postedBy.toString() !== req.user._id.toString())
      return res.status(403).json({ error: 'Not authorized' });
    if (!['open', 'accepted'].includes(request.status))
      return res.status(400).json({ error: 'Cannot cancel this request' });

    request.status = 'cancelled';
    await request.save();
    req.user.cancelledTasks += 1;
    await req.user.save();
    await calculateTrustScore(req.user._id);
    res.json({ message: 'Request cancelled' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
