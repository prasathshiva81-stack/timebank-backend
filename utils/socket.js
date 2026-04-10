const jwt = require('jsonwebtoken');
const Chat = require('../models/Chat');
const User = require('../models/User');

const setupSocket = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('_id name');
      if (!user) {
        return next(new Error('Authentication required'));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join_room', async (roomId) => {
      try {
        const chat = await Chat.findOne({ roomId });
        if (!chat) {
          socket.emit('chat_error', { message: 'Chat room is not available yet.' });
          return;
        }

        const isParticipant = chat.participants.some(
          (participant) => participant.toString() === socket.user._id.toString()
        );
        if (!isParticipant) {
          socket.emit('chat_error', { message: 'You are not allowed to join this chat.' });
          return;
        }

        socket.join(roomId);
      } catch (err) {
        socket.emit('chat_error', { message: 'Unable to join chat room.' });
      }
    });

    socket.on('send_message', async ({ roomId, senderId, senderName, text }) => {
      try {
        let chat = await Chat.findOne({ roomId });
        if (!chat) {
          socket.emit('chat_error', { message: 'Chat room is not available yet.' });
          return;
        }

        const isParticipant = chat.participants.some(
          (participant) => participant.toString() === socket.user._id.toString()
        );
        if (!isParticipant) {
          socket.emit('chat_error', { message: 'You are not allowed to send messages here.' });
          return;
        }

        const message = {
          sender: socket.user._id,
          senderName: socket.user.name,
          text,
          timestamp: new Date(),
        };
        chat.messages.push(message);
        await chat.save();

        io.to(roomId).emit('receive_message', {
          _id: message._id?.toString() || undefined,
          sender: {
            _id: socket.user._id,
            name: socket.user.name,
          },
          senderName: socket.user.name,
          text: message.text,
          timestamp: message.timestamp,
        });
      } catch (err) {
        console.error('Socket error:', err);
        socket.emit('chat_error', { message: 'Unable to send message.' });
      }
    });

    socket.on('leave_room', (roomId) => {
      socket.leave(roomId);
    });
  });
};

module.exports = { setupSocket };
