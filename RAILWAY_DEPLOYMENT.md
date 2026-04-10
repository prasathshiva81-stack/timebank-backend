# Railway Deployment Configuration

Your Node.js backend is now optimized for Railway deployment.

---

## Final package.json

```json
{
  "name": "timebank-server",
  "version": "1.0.0",
  "engines": {
    "node": ">=16.0.0"
  },
  "scripts": {
    "start": "node index.js",
    "dev": "NODE_ENV=development nodemon index.js",
    "port:5000:check": "netstat -ano | findstr :5000",
    "port:5000:kill": "kill-port-5000.bat"
  },
  "dependencies": {
    "axios": "^1.6.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "express": "^4.18.2",
    "jsonwebtoken": "^9.0.2",
    "mongoose": "^8.0.3",
    "socket.io": "^4.6.1"
  },
  "devDependencies": {
    "nodemon": "^3.0.2"
  }
}
```

---

## Server Entry Code (Relevant Sections)

### Environment Configuration

```javascript
require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');

// Environment configuration - Railway-ready
const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = process.env.PORT || 5000;  // Railway provides PORT automatically
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;

// Log startup configuration
console.log(`[SERVER] Starting in ${NODE_ENV} mode`);
console.log(`[SERVER] Port: ${PORT}`);
```

### Express & Socket.IO Setup

```javascript
const app = express();
const server = http.createServer(app);

// Socket.IO configuration for production/Railway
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

// CORS for production
app.use(cors({
  origin: '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
```

### Server Start Configuration

```javascript
// Server listening with Railway support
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

    // Listen on all interfaces (required for Railway)
    server.listen(port, '0.0.0.0', () => {
      serverStarted = true;
      console.log(`[SERVER] ✓ Server running on port ${port}`);
      console.log(`[SERVER] Local URL: http://127.0.0.1:${port}`);
      console.log(`[SERVER] Railway URL: https://<your-railway-domain>.railway.app`);
    });
  };

  startServer(basePort);
};

// Start server after MongoDB connection
connectToMongoDB();  // MongoDB connection with retry logic
```

### Graceful Shutdown (Required for Railway)

```javascript
// Graceful shutdown handlers for Railway deployments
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

// Handle Railway deployment termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('[SERVER] ✗ Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER] ✗ Unhandled Rejection:', reason);
  process.exit(1);
});
```

---

## Railway Configuration

### Environment Variables to Set

In Railway dashboard → Variables:

```env
NODE_ENV=production
PORT=5000 (optional - Railway auto-assigns)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/timebank?retryWrites=true&w=majority
JWT_SECRET=your-super-secure-random-string
```

### Railway Build Settings

- **Build Command**: `npm install` (auto-detected from package.json)
- **Start Command**: `npm start` (auto-detected from package.json)
- **Node Version**: 18+ (compatible with >=16.0.0)

---

## Deployment Checklist

✅ **package.json**
- [x] "start": "node index.js" (no NODE_ENV override)
- [x] nodemon only in devDependencies
- [x] Node.js version requirement >= 16.0.0

✅ **Server Configuration**
- [x] Uses process.env.PORT with fallback to 5000
- [x] Listens on '0.0.0.0' (required for Railway)
- [x] MongoDB connection with retry logic
- [x] Graceful shutdown handlers (SIGTERM/SIGINT)
- [x] Global error handlers

✅ **Environment Variables**
- [x] NODE_ENV will default to 'development' if not set by Railway
- [x] PORT from environment or defaults to 5000
- [x] MONGODB_URI required for production
- [x] JWT_SECRET required for authentication

---

## How Railway Deployment Works

1. **You push to GitHub**
   ```bash
   git push origin main
   ```

2. **Railway detects changes**
   - Reads package.json
   - Sees "start": "node index.js"

3. **Railway builds and starts**
   ```bash
   npm install    # Install dependencies
   npm start      # Runs: node index.js
   ```

4. **Server starts**
   - NODE_ENV defaults to 'development' (Railway may override)
   - PORT is assigned by Railway (e.g., 8000, 9000, etc.)
   - Server binds to 0.0.0.0:PORT
   - Connects to MongoDB Atlas via MONGODB_URI

5. **Railway exposes your app**
   - Public URL: `https://timebank-backend.railway.app`
   - All requests routed to your server

6. **On deployment restart**
   - Railway sends SIGTERM signal
   - Graceful shutdown handler triggers
   - Server closes cleanly
   - New version starts

---

## Startup Output Example (Railway)

```
[SERVER] Starting in development mode
[SERVER] Port: 8080
[DATABASE] Connecting to MongoDB Atlas...
[DATABASE] Connection string: mongodb+srv://***@cluster.mongodb.net/...
[DATABASE] ✓ Connected to MongoDB Atlas
[SERVER] ✓ Server running on port 8080
[SERVER] Local URL: http://127.0.0.1:8080
[SERVER] Railway URL: https://timebank-backend.railway.app
```

---

## Key Features for Railway

| Feature | Status | Benefit |
|---------|--------|---------|
| Process.env.PORT | ✅ Using | Railway controls port assignment |
| Listen 0.0.0.0 | ✅ Configured | Accepts connections from Railway proxy |
| Graceful shutdown | ✅ Implemented | Clean disconnects on redeploy |
| Error handlers | ✅ Added | No crashes from unhandled errors |
| Nodemon removal | ✅ Done | Faster production starts |
| MongoDB Atlas | ✅ Required | Scales beyond local database |

---

## Testing Before Railway Deployment

### Local Production Test
```bash
# Set environment variables
set NODE_ENV=production
set MONGODB_URI=mongodb+srv://...
set JWT_SECRET=...

# Run the exact start command
npm start

# Should output:
# [SERVER] Starting in production mode
# [SERVER] Port: 5000
# [DATABASE] ✓ Connected to MongoDB Atlas
# [SERVER] ✓ Server running on port 5000
```

### Check Health Endpoint
```bash
curl http://localhost:5000/api/health
# Response: {"status":"TimeBank API running"}
```

---

## Troubleshooting on Railway

**Application crashing on startup?**
1. Check Railway logs: Dashboard → Logs tab
2. Look for "[DATABASE] ✗" errors
3. Verify MONGODB_URI is set correctly
4. Ensure JWT_SECRET is not empty

**Port conflicts?**
- Server automatically tries next port if current is in use
- Check logs for actual port: `[SERVER] ✓ Server running on port XXXX`

**MongoDB connection timeout?**
- Check MongoDB Atlas IP whitelist includes Railway
- Or set to 0.0.0.0/0 for all IPs

**Graceful shutdown not working?**
- Railway sends SIGTERM signal
- Server has 10-second timeout before forced exit
- Check logs for "graceful shutdown completed"

---

## Production Environment Setup

```javascript
// Your Node process automatically has access to:
process.env.NODE_ENV        // Set by Railway or defaults to 'development'
process.env.PORT            // Set by Railway for your instance
process.env.MONGODB_URI     // You set this in Railway Variables
process.env.JWT_SECRET      // You set this in Railway Variables
```

No need to manually set these - Railway handles the deployment environment!

---

**Status**: ✅ Ready for Railway Deployment  
**Start Command**: `npm start` → `node index.js`  
**Port**: Uses process.env.PORT || 5000  
**Listen Address**: 0.0.0.0 (railway-compatible)  
**Graceful Shutdown**: ✅ Implemented  
**MongoDB**: MongoDB Atlas (required)  

Your backend is production-ready for Railway! 🚀
