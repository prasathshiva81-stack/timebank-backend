const express = require('express');
const Chat = require('../models/Chat');
const ServiceRequest = require('../models/ServiceRequest');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/:requestId', auth, async (req, res) => {
  try {
    const chat = await Chat.findOne({ roomId: req.params.requestId })
      .populate('messages.sender', 'name avatar');
    if (chat) {
      const isParticipant = chat.participants.some(
        (participant) => participant.toString() === req.user._id.toString()
      );
      if (!isParticipant) {
        return res.status(403).json({ error: 'Not authorized to access this chat' });
      }

      return res.json(chat);
    }

    const request = await ServiceRequest.findById(req.params.requestId);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    const isRequester = request.postedBy.toString() === req.user._id.toString();
    const isVolunteer = request.acceptedBy && request.acceptedBy.toString() === req.user._id.toString();

    if (!isRequester && !isVolunteer) {
      return res.status(403).json({ error: 'Not authorized to access this chat' });
    }

    res.json({ messages: [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
