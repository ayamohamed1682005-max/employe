require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const { connectDB, getDbStatus } = require('./src/config/db');
const employeeRoutes = require('./src/routes/employees');
const attendanceRoutes = require('./src/routes/attendance');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/attendance_db';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Healthcheck endpoint (does not require DB to respond)
app.get('/api/health', (req, res) => {
  const dbConnected = getDbStatus();
  res.json({
    ok: true,
    dbConnected,
    workStartTime: process.env.WORK_START_TIME || '09:00',
    lateGraceMinutes: Number(process.env.LATE_GRACE_MINUTES || 15),
  });
});

// Guard DB-dependent API routes when MongoDB is disconnected
app.use('/api', (req, res, next) => {
  if (!getDbStatus()) {
    return res.status(503).json({
      error: 'قاعدة البيانات (MongoDB) غير متصلة حالياً. تأكد من تشغيل خدمة MongoDB أو إعداد MONGODB_URI في ملف .env',
    });
  }
  next();
});

app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);

// Fallback to index.html for unknown non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  try {
    await connectDB(MONGODB_URI);
  } catch (err) {
    console.error('⚠️  Could not connect to MongoDB on startup:', err.message);
    console.error('   Make sure MongoDB is running or update MONGODB_URI in .env');
  }

  app.listen(PORT, () => {
    console.log(`🚀 Attendance System running at http://localhost:${PORT}`);
  });
}

startServer();
