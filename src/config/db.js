const mongoose = require('mongoose');

let isConnected = false;

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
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
