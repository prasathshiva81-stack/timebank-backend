# Production Server Verification Guide

This guide helps you verify your production-ready backend is working correctly.

## Pre-Deployment Testing

### 1. Local Testing

Before deploying, test locally:

```bash
cd server

# Install dependencies
npm install

# Set environment variables locally
NODE_ENV=development npm start

# Expected output:
# [SERVER] Starting in development mode
# [SERVER] Port: 5000
# [DATABASE] Connecting to MongoDB...
# [DATABASE] ✓ MongoDB connected successfully
# [SERVER] ✓ Server running on port 5000
# [SERVER] Local URL: http://127.0.0.1:5000
# [SERVER] LAN URL: http://192.168.x.x:5000  (varies by network)
```

### 2. Health Check

Test the health endpoint:

```bash
curl http://localhost:5000/api/health
# Expected: {"status":"TimeBank API running"}
```

### 3. Test Database Connection

```bash
# Check if you can query the database through an API endpoint
curl http://localhost:5000/api/auth/status
# Should return successfully without "connection" errors
```

## Production Validation Checklist

### Environment Variables ✅

Verify all required variables are set:

```bash
# On Railway:
# Go to Variables tab → Confirm these are set:
# - NODE_ENV: production
# - MONGODB_URI: mongodb+srv://...
# - JWT_SECRET: (hidden, but should be 32+ characters)
# - PORT: (optional, platform may override)

# On Render:
# Go to Settings → Environment tab → Confirm same variables
```

### Server Startup ✅

```bash
# Expected logs on deployment platform:
# [SERVER] Starting in production mode
# [SERVER] Port: 5000
# [DATABASE] Connecting to MongoDB...
# [DATABASE] ✓ MongoDB connected successfully
# [SERVER] ✓ Server running on port 5000
```

If you see different logs, check:
- Is `NODE_ENV=production` set?
- Is `MONGODB_URI` pointing to MongoDB Atlas?
- Is `JWT_SECRET` set to a non-empty value?

### Health Endpoint Test ✅

```bash
# Replace URL with your actual deployment URL
curl https://your-backend-url.com/api/health

# Expected response:
# {"status":"TimeBank API running"}

# Expected status code: 200
```

### Database Connection Test ✅

The server automatically tests DB connection on startup:

```bash
# Check deployment logs for:
# [DATABASE] ✓ MongoDB connected successfully

# If you see:
# [DATABASE] ✗ MongoDB connection failed
# Then check:
# - MONGODB_URI format is correct
# - Username and password are correct
# - IP whitelist includes deployment platform
```

### CORS Configuration Test ✅

Test from your frontend:

```javascript
// From your Flutter backend call
fetch('https://your-backend-url.com/api/health')
  .then(r => r.json())
  .then(data => console.log('CORS works:', data))
  .catch(e => console.error('CORS error:', e))

// Should log: CORS works: {status: "TimeBank API running"}
```

### Socket.IO Connection Test ✅

Test real-time connection:

```javascript
// From browser console or Node.js
const io = require('socket.io-client');

const socket = io('https://your-backend-url.com', {
  auth: {
    token: 'your-valid-jwt-token-here'
  }
});

socket.on('connect', () => {
  console.log('✓ Socket.IO connected');
  socket.disconnect();
});

socket.on('connect_error', (err) => {
  console.error('✗ Socket.IO error:', err.message);
});

// Should log: ✓ Socket.IO connected
// Or error if token is invalid/missing
```

### API Endpoint Testing ✅

Test your API endpoints:

```bash
# Test authentication
curl -X POST https://your-backend-url.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

# Should return user data or error message (not 500)

# Test protected endpoint (requires auth)
curl -X GET https://your-backend-url.com/api/users/me \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Should return user data or 401 if no token
```

## Deployment Platform Verification

### Railway Verification

1. **Check Logs**
   ```
   Dashboard → Your Project → Logs tab
   Scroll through recent logs, look for:
   - "[SERVER] ✓ Server running on port"
   - "[DATABASE] ✓ MongoDB connected successfully"
   ```

2. **Check Domains**
   ```
   Dashboard → Your Project → Settings
   Your auto-generated URL shown there (e.g., project-name.railway.app)
   ```

3. **View Environment Variables**
   ```
   Dashboard → Variables tab
   Confirm MONGODB_URI, JWT_SECRET, NODE_ENV are set
   ```

### Render Verification

1. **Check Logs**
   ```
   Dashboard → Your Service → Logs
   Look for same success messages
   ```

2. **Check Domain**
   ```
   Your URL format: https://service-name.onrender.com
   Listed on service dashboard
   ```

3. **View Environment**
   ```
   Settings → Environment
   Confirm variables are set correctly
   ```

## Common Issues & Solutions

### Issue: MongoDB Connection Timeout

**Symptoms:**
```
[DATABASE] ✗ MongoDB connection failed: Error: connect ENOTFOUND
```

**Solutions:**
1. Check MONGODB_URI is correct (no typos)
2. Verify IP whitelist in MongoDB Atlas (Settings → Security → Network Access)
3. Add `0.0.0.0/0` to allow all IPs (for testing only)
4. Verify username/password are correct in connection string

### Issue: Port Already in Use

**Symptoms:**
```
[SERVER] ⚠ Port 5000 in use, trying port 5001
```

**Solution:** This is normal on shared platforms. Server auto-selects next port.

### Issue: Socket.IO Connection Refused

**Symptoms:**
```
Socket.IO connection error
```

**Solutions:**
1. Verify JWT token is valid (check expiration)
2. Check backend URL in Flutter app matches deployment URL
3. Verify Socket.IO is enabled and running
4. Check CORS configuration allows your frontend

### Issue: CORS Errors from Frontend

**Symptoms:**
```
Cross-Origin Request Blocked
```

**Solutions:**
CORS is already configured to allow all origins. If still failing:
1. Check deployment URL is correct
2. Verify HTTPS is being used
3. Check request headers don't contain credentials when not allowed

### Issue: 502 Bad Gateway

**Symptoms:**
```
502 Bad Gateway from deployment platform
```

**Solutions:**
1. Check deployment logs for errors
2. Verify database connection is OK
3. Ensure Node.js version compatible (18+)
4. Restart the service from deployment dashboard

## Performance Testing

### Connection Speed Test

```bash
# Measure response time
time curl https://your-backend-url.com/api/health

# Should respond within 200-500ms
```

### Load Test (Optional)

```bash
# Using Apache Bench (install: apt-get install apache2-utils)
ab -n 100 -c 10 https://your-backend-url.com/api/health

# Results show:
# - Requests per second
# - Average response time
# - Min/max response times
```

### Database Query Performance

Monitor MongoDB Atlas:
```
MongoDB Atlas → Your Cluster → Metrics
Check database operations per second, network throughput
Should be reasonable for expected load
```

## Graceful Shutdown Verification

On deployment platforms:

1. **Deploy new version** (platform sends SIGTERM)
2. **Watch logs** for:
   ```
   [SERVER] SIGTERM received - starting graceful shutdown...
   [SERVER] HTTP server closed
   [DATABASE] MongoDB connection closed
   [SERVER] ✓ Graceful shutdown completed
   ```
3. **New version** automatically starts with same output

This ensures:
- Existing requests complete
- Database connections close cleanly
- Resources are released properly
- Zero downtime deployment ✓

## Monitoring & Maintenance

### Weekly Checks

- [ ] Verify health endpoint responds
- [ ] Check error rates in logs
- [ ] Monitor database size (MongoDB Atlas)
- [ ] Review connection pool health

### Monthly Checks

- [ ] Update Node.js dependencies: `npm update`
- [ ] Verify database backups (MongoDB Atlas)
- [ ] Review slow query logs
- [ ] Check for deprecated code/APIs

### Quarterly Checks

- [ ] Security audit of dependencies: `npm audit`
- [ ] Load testing with increased concurrency
- [ ] Disaster recovery drill
- [ ] Update to latest Node.js version

## Support Resources

- **Node.js Docs**: https://nodejs.org/docs
- **MongoDB Atlas**: https://docs.mongodb.com/atlas
- **Railway Docs**: https://docs.railway.app
- **Render Docs**: https://render.com/docs

---

**Your production server is verified and ready! 🚀**
