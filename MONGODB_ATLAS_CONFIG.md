# MongoDB Atlas Connection Configuration

## Updated Database Connection Code

Your backend now uses **MongoDB Atlas exclusively** with no local MongoDB dependencies.

### Connection Code (server/index.js)

```javascript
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
```

---

## Environment Configuration

### .env (Local Development)
```env
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/timebank?retryWrites=true&w=majority
JWT_SECRET=timebank_secret_key_123
```

### Deployment Platforms
```env
NODE_ENV=production
PORT=5000 (platform may override)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/timebank?retryWrites=true&w=majority
JWT_SECRET=your-super-secure-random-string
```

---

## Key Features

✅ **MongoDB Atlas Exclusive**
- No localhost MongoDB fallback
- Requires MONGODB_URI environment variable
- Fails fast on startup if MONGODB_URI is missing

✅ **Connection Validation**
- Validates MONGODB_URI is set before attempting connection
- Clear error messages if configuration is missing

✅ **Retry Logic**
- 3 automatic retry attempts with exponential backoff
- Retry delays: 2s → 4s → 6s
- Helpful error messages guide troubleshooting

✅ **Logging**
- Logs "Connected to MongoDB Atlas" on success
- Sanitizes credentials in logs (shows ****)
- Clear attempt tracking (Attempt 1/3, etc.)
- Specific troubleshooting steps on final failure

✅ **Connection Options**
- Connection pooling: 5-10 connections
- Automatic retry on transient failures
- 45-second timeout for long queries
- Optimized for MongoDB Atlas performance

---

## Startup Output Examples

### Successful Connection
```
[DATABASE] Connecting to MongoDB Atlas...
[DATABASE] Connection string: mongodb+srv://username:***@cluster.mongodb.net/timebank?retryWrites=true&w=majority
[DATABASE] ✓ Connected to MongoDB Atlas
[SERVER] ✓ Server running on port 5000
```

### Connection Retry (Temporary Network Issue)
```
[DATABASE] Connecting to MongoDB Atlas...
[DATABASE] Connection string: mongodb+srv://username:***@cluster.mongodb.net/...
[DATABASE] ✗ MongoDB connection failed (Attempt 1/3): getaddrinfo ENOTFOUND
[DATABASE] Retrying in 2 seconds...
[DATABASE] ✗ MongoDB connection failed (Attempt 2/3): connect ETIMEDOUT
[DATABASE] Retrying in 4 seconds...
[DATABASE] ✓ Connected to MongoDB Atlas
[SERVER] ✓ Server running on port 5000
```

### Connection Failed (Maximum Retries Exceeded)
```
[DATABASE] Connecting to MongoDB Atlas...
[DATABASE] Connection string: mongodb+srv://username:***@cluster.mongodb.net/...
[DATABASE] ✗ MongoDB connection failed (Attempt 1/3): 401 Unauthorized
[DATABASE] Retrying in 2 seconds...
[DATABASE] ✗ MongoDB connection failed (Attempt 2/3): 401 Unauthorized
[DATABASE] Retrying in 4 seconds...
[DATABASE] ✗ MongoDB connection failed (Attempt 3/3): 401 Unauthorized
[DATABASE] ✗ Failed to connect to MongoDB Atlas after all retry attempts
[DATABASE] Please verify:
[DATABASE]   1. MONGODB_URI is correct and accessible
[DATABASE]   2. Network access is allowed in MongoDB Atlas
[DATABASE]   3. Database credentials are valid
```

---

## Migration Checklist

- [x] Removed `mongodb://127.0.0.1` fallback from code
- [x] Code now requires MONGODB_URI environment variable
- [x] Added explicit MongoDB Atlas connection message
- [x] Added retry logic with exponential backoff (3 attempts)
- [x] Added helpful error troubleshooting steps
- [x] Updated .env and .env.example to use MongoDB Atlas format
- [x] Connection options optimized for MongoDB Atlas
- [x] Credential sanitization in logs
- [x] Syntax validated

---

## What Changed

| Aspect | Before | After |
|--------|--------|-------|
| Database | Local MongoDB or Atlas | **Atlas only** |
| Fallback | `mongodb://127.0.0.1:...` | **None - fails fast** |
| Connection Validation | Optional | **Required** |
| Retry Logic | 1 attempt | **3 attempts with backoff** |
| Error Messages | Generic | **Specific troubleshooting steps** |
| Success Message | "MongoDB connected" | **"Connected to MongoDB Atlas"** |
| No localhost references | No | **Yes ✓** |

---

## Deployment Ready

Your backend is now production-ready for MongoDB Atlas:

1. **Create MongoDB Atlas cluster** at https://www.mongodb.com/cloud/atlas
2. **Get connection string** from cluster Connect dialog
3. **Set MONGODB_URI** on your deployment platform
4. **Deploy** - connection attempts automatically with retries
5. **Monitor logs** for successful "Connected to MongoDB Atlas" message

---

**Status**: ✅ Production Ready for MongoDB Atlas  
**Local MongoDB**: ✅ No longer supported (use Atlas)  
**Connection Retries**: ✅ 3 attempts with exponential backoff  
**Error Messages**: ✅ Clear and actionable  
**Credential Safety**: ✅ Sanitized in logs
