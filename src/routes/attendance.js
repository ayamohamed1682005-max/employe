const express = require('express');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const { getLocalDateString, computeAttendanceStatus } = require('../utils/time');

const router = express.Router();

async function findActiveEmployeeByCode(code) {
  if (!code || !String(code).trim()) {
    return { error: 'يرجى إدخال كود الموظف', status: 400 };
  }
  const normalized = String(code).trim().toUpperCase();
  const employee = await Employee.findOne({ employeeCode: normalized });

  if (!employee) {
    return { error: `لا يوجد موظف بالكود (${normalized})`, status: 404 };
  }
  if (!employee.isActive) {
    return { error: `حساب الموظف (${employee.name}) غير نشط حالياً`, status: 403 };
  }
  return { employee };
}

// POST /api/attendance/check-in
router.post('/check-in', async (req, res) => {
  try {
    const { employeeCode, notes = '' } = req.body;
    const { employee, error, status } = await findActiveEmployeeByCode(employeeCode);
    if (error) return res.status(status).json({ error });

    const today = getLocalDateString();
    const existing = await Attendance.findOne({ employee: employee._id, date: today });

    if (existing) {
      return res.status(409).json({
        error: `تم تسجيل حضور (${employee.name}) مسبقاً اليوم`,
        record: existing,
      });
    }

    const now = new Date();
    const attendanceStatus = computeAttendanceStatus(now);

    const record = await Attendance.create({
      employee: employee._id,
      date: today,
      checkIn: now,
      status: attendanceStatus,
      notes: notes.trim(),
    });

    const populated = await record.populate('employee', 'employeeCode name department position');

    res.status(201).json({
      message:
        attendanceStatus === 'late'
          ? `تم تسجيل حضور (${employee.name}) - متأخر`
          : `تم تسجيل حضور (${employee.name}) بنجاح`,
      record: populated,
    });
  } catch (err) {
    res.status(500).json({ error: 'فشل في تسجيل الحضور', details: err.message });
  }
});

// POST /api/attendance/check-out
router.post('/check-out', async (req, res) => {
  try {
    const { employeeCode, notes } = req.body;
    const { employee, error, status } = await findActiveEmployeeByCode(employeeCode);
    if (error) return res.status(status).json({ error });

    const today = getLocalDateString();
    const record = await Attendance.findOne({ employee: employee._id, date: today });

    if (!record) {
      return res.status(404).json({
        error: `لم يتم تسجيل حضور (${employee.name}) اليوم بعد`,
      });
    }

    if (record.checkOut) {
      return res.status(409).json({
        error: `تم تسجيل انصراف (${employee.name}) مسبقاً اليوم`,
        record,
      });
    }

    const now = new Date();
    const diffMs = now.getTime() - new Date(record.checkIn).getTime();
    const workMinutes = Math.max(0, Math.round(diffMs / 60000));

    record.checkOut = now;
    record.workMinutes = workMinutes;
    if (notes && notes.trim()) {
      record.notes = record.notes ? `${record.notes} | ${notes.trim()}` : notes.trim();
    }

    await record.save();
    const populated = await record.populate('employee', 'employeeCode name department position');

    res.json({
      message: `تم تسجيل انصراف (${employee.name}) بنجاح`,
      record: populated,
    });
  } catch (err) {
    res.status(500).json({ error: 'فشل في تسجيل الانصراف', details: err.message });
  }
});

// GET /api/attendance/today
router.get('/today', async (req, res) => {
  try {
    const today = getLocalDateString();
    const [records, totalEmployees] = await Promise.all([
      Attendance.find({ date: today })
        .populate('employee', 'employeeCode name department position')
        .sort({ checkIn: -1 })
        .lean(),
      Employee.countDocuments({ isActive: true }),
    ]);

    const presentCount = records.length;
    const lateCount = records.filter((r) => r.status === 'late').length;
    const checkedOutCount = records.filter((r) => Boolean(r.checkOut)).length;
    const absentCount = Math.max(0, totalEmployees - presentCount);

    res.json({
      date: today,
      stats: {
        totalEmployees,
        presentCount,
        lateCount,
        checkedOutCount,
        absentCount,
      },
      records,
    });
  } catch (err) {
    res.status(500).json({ error: 'فشل في جلب حضور اليوم', details: err.message });
  }
});

// GET /api/attendance
router.get('/', async (req, res) => {
  try {
    const { from, to, date, employeeId, status } = req.query;
    const filter = {};

    if (date) {
      filter.date = date;
    } else if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = from;
      if (to) filter.date.$lte = to;
    }

    if (employeeId) {
      filter.employee = employeeId;
    }

    if (status === 'present' || status === 'late') {
      filter.status = status;
    }

    const records = await Attendance.find(filter)
      .populate('employee', 'employeeCode name department position')
      .sort({ date: -1, checkIn: -1 })
      .limit(500)
      .lean();

    res.json({ records });
  } catch (err) {
    res.status(500).json({ error: 'فشل في جلب سجل الحضور', details: err.message });
  }
});

module.exports = router;
