require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const os = require('os');
const { Server } = require('socket.io');
const mongoose = require('mongoose');

// Environment configuration
const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;

// Validate required environment variables for production
if (NODE_ENV === 'production') {
  if (!MONGODB_URI) {
    console.error('ERROR: MONGODB_URI environment variable is required for production');
    process.exit(1);
  }
  if (!JWT_SECRET) {
    console.error('ERROR: JWT_SECRET environment variable is required for production');
    process.exit(1);
  }
}

// Log environment info
console.log(`[SERVER] Starting in ${NODE_ENV} mode`);
console.log(`[SERVER] Port: ${PORT}`);

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const requestRoutes = require('./routes/requests');
const transactionRoutes = require('./routes/transactions');
const chatRoutes = require('./routes/chat');
const { setupSocket } = require('./utils/socket');

const app = express();
const server = http.createServer(app);

// Socket.IO configuration for production
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  upgradeTimeout: 30000,
  pingInterval: 25000,
  pingTimeout: 60000,
});

// CORS configuration - enabled for all origins as requested
app.use(cors({
  origin: '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/chat', chatRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'TimeBank API running' }));

setupSocket(io);

// MongoDB Atlas connection
// MONGODB_URI is required - should be set in environment variables
// Example: mongodb+srv://username:password@cluster.mongodb.net/timebank?retryWrites=true&w=majority
if (!MONGODB_URI) {
  console.error('[DATABASE] ✗ MONGODB_URI environment variable is required');
  console.error('[DATABASE] Please set MONGODB_URI to your MongoDB Atlas connection string');
  process.exit(1);
}

const sanitizeMongoUri = (uri) => uri.replace(/(mongodb(?:\+srv)?:\/\/[^:\s\/]+):[^@\s]+@/i, '$1:***@');

console.log('[DATABASE] Connecting to MongoDB Atlas...');
console.log('[DATABASE] Connection string:', sanitizeMongoUri(MONGODB_URI));

// MongoDB connection options optimized for MongoDB Atlas
const mongooseOptions = {
  maxPoolSize: 10,
  minPoolSize: 5,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  retryWrites: true,
  retryReads: true,
};

// MongoDB Atlas connection with retry logic
const connectToMongoDB = (attempt = 1, maxAttempts = 3) => {
  mongoose.connect(MONGODB_URI, mongooseOptions)
    .then(() => {
      console.log('[DATABASE] ✓ Connected to MongoDB Atlas');
      startServerWithRetry(PORT);
    })
    .catch((err) => {
      console.error(`[DATABASE] ✗ MongoDB connection failed (Attempt ${attempt}/${maxAttempts}):`, err.message);
      
      if (attempt < maxAttempts) {
        const retryDelay = 2000 * attempt; // Exponential backoff: 2s, 4s, 6s
        console.log(`[DATABASE] Retrying in ${retryDelay / 1000} seconds...`);
        setTimeout(() => {
          connectToMongoDB(attempt + 1, maxAttempts);
        }, retryDelay);
      } else {
        console.error('[DATABASE] ✗ Failed to connect to MongoDB Atlas after all retry attempts');
        console.error('[DATABASE] Please verify:');
        console.error('[DATABASE]   1. MONGODB_URI is correct and accessible');
        console.error('[DATABASE]   2. Network access is allowed in MongoDB Atlas');
        console.error('[DATABASE]   3. Database credentials are valid');
        process.exit(1);
      }
    });
};

// Start MongoDB connection process
connectToMongoDB();

const getLocalNetworkAddresses = () => {
  const interfaces = os.networkInterfaces();
  const addresses = [];

  for (const iface of Object.values(interfaces)) {
    if (!iface) continue;
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push(net.address);
      }
    }
  }

  return [...new Set(addresses)];
};

const startServerWithRetry = (basePort) => {
  let serverStarted = false;

  const startServer = (port) => {
    if (serverStarted) return;

    server.once('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        console.warn(`[SERVER] ⚠ Port ${port} in use, trying port ${port + 1}`);
        return startServer(port + 1);
      }
      console.error('[SERVER] ✗ Server error:', err.message);
      process.exit(1);
    });

    server.listen(port, '0.0.0.0', () => {
      serverStarted = true;
      console.log(`[SERVER] ✓ Server running on port ${port}`);
      console.log(`[SERVER] Local URL: http://127.0.0.1:${port}`);

      const localNetworkAddresses = getLocalNetworkAddresses();
      if (localNetworkAddresses.length > 0) {
        localNetworkAddresses.forEach((ip) => {
          console.log(`[SERVER] LAN URL: http://${ip}:${port}`);
        });
      } else if (NODE_ENV === 'development') {
        console.log('[SERVER] No LAN IP detected. Connect to the same WiFi and retry if testing on real devices.');
      }
    });
  };

  startServer(basePort);
};

// Graceful shutdown handlers
const gracefulShutdown = async (signal) => {
  console.log(`\n[SERVER] ${signal} received - starting graceful shutdown...`);
  
  server.close(async () => {
    console.log('[SERVER] HTTP server closed');
    
    try {
      await mongoose.disconnect();
      console.log('[DATABASE] MongoDB connection closed');
    } catch (err) {
      console.error('[DATABASE] Error closing MongoDB:', err.message);
    }
    
    console.log('[SERVER] ✓ Graceful shutdown completed');
    process.exit(0);
  });

  // Force exit after 10 seconds if graceful shutdown takes too long
  setTimeout(() => {
    console.error('[SERVER] ✗ Graceful shutdown timeout - forcing exit');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('[SERVER] ✗ Uncaught Exception:', err);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER] ✗ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
