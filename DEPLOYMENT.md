# TimeBank Backend - Production Deployment Guide

This guide covers deploying your Node.js backend to Railway, Render, or other cloud platforms.

## Prerequisites

- Node.js 16+ installed locally
- MongoDB Atlas account (for cloud MongoDB)
- Railway or Render account
- Git repository (for deployments)

---

## Environment Variables Setup

### Required Variables for Production

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/timebank?retryWrites=true&w=majority
JWT_SECRET=your-super-secure-random-string-here
```

### Optional Variables

```env
ML_SERVICE_URL=https://your-ml-service-url.com
CLIENT_URL=https://your-frontend-domain.com
```

---

## Deployment Steps

### 1. MongoDB Atlas Setup

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a new project and cluster (free tier available)
3. Create a database user with strong password
4. Whitelist your IP (or allow all IPs: 0.0.0.0/0)
5. Copy the connection string
6. Replace `<username>` and `<password>` with your credentials
7. Use this as your `MONGODB_URI`

Example connection string:
```
mongodb+srv://timebank_user:secure_password@timebank-cluster.mongodb.net/timebank?retryWrites=true&w=majority
```

### 2. Generate JWT Secret

Generate a secure random string for `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and use it as your `JWT_SECRET`.

### 3. Deploy to Railway

1. **Connect GitHub Repository**
   - Push your code to GitHub
   - Go to [Railway.app](https://railway.app)
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your timebank repository

2. **Configure Environment Variables**
   - Go to Variables tab in Railway dashboard
   - Add all required environment variables:
     - `NODE_ENV`: `production`
     - `PORT`: (Railway auto-assigns, leave empty or use 5000)
     - `MONGODB_URI`: Your MongoDB Atlas connection string
     - `JWT_SECRET`: Your generated secret

3. **Set Build Command**
   - Railway auto-detects `npm start` from package.json
   - No custom build command needed

4. **Deploy**
   - Railway automatically deploys when you push to GitHub
   - Check logs in Railway dashboard for errors

5. **Get Your URL**
   - Your backend URL will be: `https://your-project-name.railway.app`

### 4. Deploy to Render

1. **Connect GitHub Repository**
   - Go to [Render.com](https://render.com)
   - Click "New +" → "Web Service"
   - Connect your GitHub repository

2. **Configure Service**
   - Name: `timebank-backend`
   - Environment: `Node`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: Choose your preferred plan

3. **Add Environment Variables**
   - In "Environment" section, add:
     - `NODE_ENV`: `production`
     - `MONGODB_URI`: Your MongoDB Atlas connection string
     - `JWT_SECRET`: Your generated secret
     - `PORT`: `5000`

4. **Deploy**
   - Click "Create Web Service"
   - Render will build and deploy automatically
   - Monitor deployment in the dashboard

5. **Get Your URL**
   - Your backend URL will be: `https://timebank-backend.onrender.com`

### 5. Deploy to Heroku (Legacy Alternative)

⚠️ **Note**: Heroku ended free tier support in 2022. Use Railway or Render instead.

---

## Verifying Deployment

### Health Check Endpoint

Test your deployment with:

```bash
curl https://your-backend-url.com/api/health
```

Expected response:
```json
{ "status": "TimeBank API running" }
```

### Check Logs

**Railway:**
- View logs in Railway dashboard under "Logs" tab

**Render:**
- View logs in Render dashboard under "Logs" tab

**Local Testing:**
```bash
npm start
# Should show:
# [SERVER] Starting in production mode
# [SERVER] Port: 5000
# [DATABASE] ✓ MongoDB connected successfully
# [SERVER] ✓ Server running on port 5000
```

---

## Troubleshooting

### MongoDB Connection Failures

**Error**: `MongoDB connection failed`

**Solutions**:
1. Verify `MONGODB_URI` is correct
2. Check MongoDB Atlas IP whitelist (should include your deployment IP)
3. Verify database user password is correct
4. Check database name in connection string

### Port Already in Use

Server automatically tries next port if current one is in use.
Check logs to see which port was assigned.

### JWT Authentication Errors

**Error**: `Authentication required` on Socket.IO connections

**Solutions**:
1. Ensure `JWT_SECRET` matches the secret used to generate tokens
2. Frontend must send valid JWT token in Socket.IO handshake
3. Check token expiration time

### CORS Errors

Currently configured to allow all origins. If you want to restrict:

Edit `server/index.js` CORS configuration:
```javascript
app.use(cors({
  origin: ['https://your-frontend-domain.com'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

---

## Production Checklist

- [ ] MongoDB Atlas cluster created and configured
- [ ] Strong `JWT_SECRET` generated and set
- [ ] `NODE_ENV=production` in environment variables
- [ ] All required environment variables added to deployment platform
- [ ] Health check endpoint returns 200 status
- [ ] Database connection working
- [ ] Backend URL updated in Flutter app's `ApiConfig`
- [ ] Socket.IO connections working with real-time chat
- [ ] Graceful shutdown handled (SIGTERM/SIGINT)

---

## Performance Optimization

The server includes optimizations for production:

1. **Connection Pooling**: MongoDB maxPoolSize=10, minPoolSize=5
2. **Timeouts**: Socket.IO pingInterval=25s, pingTimeout=60s
3. **Request Limits**: 10MB JSON/urlencoded payload limits
4. **Error Handling**: Graceful shutdown with 10-second timeout
5. **Logging**: Structured logging with timestamps and status indicators

---

## Environment Variable Reference

| Variable | Required | Example | Notes |
|----------|----------|---------|-------|
| `NODE_ENV` | Yes | `production` | Set to `production` for deployment |
| `PORT` | No | `5000` | Cloud platforms may override this |
| `MONGODB_URI` | Yes | `mongodb+srv://...` | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | `abc123...` | 32+ character random string |
| `ML_SERVICE_URL` | No | `https://ml.example.com` | Only if running ML service |
| `CLIENT_URL` | No | `https://frontend.example.com` | For frontend URL reference |

---

## Support

For issues, check:
1. Deployment platform logs
2. MongoDB Atlas connection status
3. Environment variables are set correctly
4. Network connectivity between services

Keep your dependencies updated:
```bash
npm outdated
npm update
```
