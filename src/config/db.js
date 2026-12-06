const dns = require('dns');
const mongoose = require('mongoose');

let isConnected = false;

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  // Fallback to public DNS if local resolver refuses mongodb+srv SRV lookups
  if (uri.startsWith('mongodb+srv://')) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    isConnected = true;
    console.log('✅ Connected to MongoDB');
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('⚠️  Disconnected from MongoDB');
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    console.error('❌ MongoDB connection error:', err.message);
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}

function getDbStatus() {
  // 1 = connected
  return mongoose.connection.readyState === 1 && isConnected;
}

module.exports = { connectDB, getDbStatus };
