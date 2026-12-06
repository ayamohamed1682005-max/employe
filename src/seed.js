require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const Employee = require('./models/Employee');

const sampleEmployees = [
  {
    employeeCode: 'EMP-101',
    name: 'أحمد محمود',
    department: 'التطوير',
    position: 'مهندس برمجيات',
    phone: '01012345678',
  },
  {
    employeeCode: 'EMP-102',
    name: 'سارة علي',
    department: 'الموارد البشرية',
    position: 'أخصائي موارد بشرية',
    phone: '01023456789',
  },
  {
    employeeCode: 'EMP-103',
    name: 'محمد حسن',
    department: 'التصميم',
    position: 'مصمم واجهات UI/UX',
    phone: '01112345678',
  },
  {
    employeeCode: 'EMP-104',
    name: 'نور الهدى إبراهيم',
    department: 'المبيعات',
    position: 'مسؤول مبيعات',
    phone: '01212345678',
  },
  {
    employeeCode: 'EMP-105',
    name: 'عمر خالد',
    department: 'الدعم الفني',
    position: 'مهندس دعم فني',
    phone: '01512345678',
  },
];

async function seed() {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/attendance_db';
    await connectDB(uri);

    for (const emp of sampleEmployees) {
      await Employee.updateOne(
        { employeeCode: emp.employeeCode },
        { $setOnInsert: emp },
        { upsert: true }
      );
    }

    console.log('✅ Sample employees seeded successfully.');
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
