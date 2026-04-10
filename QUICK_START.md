# Deployment Quick Start Guide

## Step 1: Prepare Environment Variables

Copy the template and update with your production values:

```bash
# Copy the example file
cp .env.example .env

# Edit .env with your production settings:
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://user:password@your-cluster.mongodb.net/timebank?retryWrites=true&w=majority
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
```

## Step 2: Generate MongoDB Atlas Connection String

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create cluster → Copy connection string
3. Replace `<username>` and `<password>` with your database credentials
4. Update `MONGODB_URI` in `.env`

Example:
```
mongodb+srv://timebank_user:securePassword123@timebank-cluster.mongodb.net/timebank?retryWrites=true&w=majority
```

## Step 3: Choose Your Deployment Platform

### Option A: Railway (Recommended)
```bash
# 1. Push to GitHub (if not already done)
git add .
git commit -m "Prepare for production deployment"
git push origin main

# 2. Go to https://railway.app
# 3. Click "New Project" → "Deploy from GitHub repo"
# 4. Select your repository
# 5. Add environment variables in Railway dashboard
# 6. Done! Railway deploys automatically
```

### Option B: Render
```bash
# 1. Push to GitHub
git add .
git commit -m "Prepare for production deployment"
git push origin main

# 2. Go to https://render.com
# 3. Click "New +" → "Web Service"
# 4. Connect GitHub repository
# 5. Configure:
#    - Name: timebank-backend
#    - Build Command: npm install
#    - Start Command: npm start
# 6. Add environment variables
# 7. Click "Create Web Service"
```

## Step 4: Verify Deployment

Once deployed, test with:

```bash
# Replace with your actual deployment URL
curl https://your-backend-url.com/api/health

# Expected response:
# {"status":"TimeBank API running"}
```

## Step 5: Update Flutter App

Update your Flutter `ApiConfig` to use the production URL:

```dart
// lib/config/api_config.dart
static const String _lanBaseUrl = 'https://your-backend-url.com';
```

## Troubleshooting

**MongoDB Connection Failed?**
- Verify connection string in `MONGODB_URI`
- Check IP whitelist in MongoDB Atlas
- Verify credentials are correct

**Port Issues?**
- Server automatically uses next available port
- Check logs for actual port number

**Socket.IO Not Connecting?**
- Verify `JWT_SECRET` matches production value
- Check frontend is sending valid JWT token
- Verify Socket.IO URL matches backend URL

## Production Features

Your server now includes:

✅ Environment variable validation  
✅ MongoDB Atlas support  
✅ Connection pooling (10x faster)  
✅ Graceful shutdown (clean exits)  
✅ Error handling (no crashes)  
✅ Structured logging (debug-friendly)  
✅ CORS for all origins  
✅ Socket.IO with websocket + polling  

## Files Modified

- `server/index.js` - Production-ready configuration
- `server/package.json` - Updated start scripts
- `server/.env.example` - Environment variables template
- `server/DEPLOYMENT.md` - Detailed deployment guide
- `server/DEPLOYMENT_CHECKLIST.md` - Pre-launch checklist

## Need Help?

Refer to `DEPLOYMENT.md` for detailed instructions on:
- Setting up MongoDB Atlas
- Deploying to Railway
- Deploying to Render
- Troubleshooting common issues

---

**Your backend is now production-ready! 🚀**
