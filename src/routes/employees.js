const express = require('express');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');

const router = express.Router();

// Generate next employee code like EMP-101
async function generateEmployeeCode() {
  const count = await Employee.countDocuments();
  let num = 101 + count;
  while (await Employee.exists({ employeeCode: `EMP-${num}` })) {
    num += 1;
  }
  return `EMP-${num}`;
}

// GET /api/employees
router.get('/', async (req, res) => {
  try {
    const { search = '', department = '', active } = req.query;
    const filter = {};

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { employeeCode: regex }, { position: regex }];
    }

    if (department.trim()) {
      filter.department = department.trim();
    }

    if (active === 'true') filter.isActive = true;
    if (active === 'false') filter.isActive = false;

    const employees = await Employee.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ employees });
  } catch (err) {
    res.status(500).json({ error: 'فشل في جلب بيانات الموظفين', details: err.message });
  }
});

// POST /api/employees
router.post('/', async (req, res) => {
  try {
    const { employeeCode, name, department, position, phone } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'اسم الموظف مطلوب' });
    }

    const code =
      employeeCode && employeeCode.trim()
        ? employeeCode.trim().toUpperCase()
        : await generateEmployeeCode();

    const existing = await Employee.findOne({ employeeCode: code });
    if (existing) {
      return res.status(409).json({ error: `كود الموظف (${code}) مسجل بالفعل` });
    }

    const employee = await Employee.create({
      employeeCode: code,
      name: name.trim(),
      department: department?.trim() || 'عام',
      position: position?.trim() || 'موظف',
      phone: phone?.trim() || '',
    });

    res.status(201).json({ message: 'تمت إضافة الموظف بنجاح', employee });
  } catch (err) {
    res.status(500).json({ error: 'فشل في إضافة الموظف', details: err.message });
  }
});

// PATCH /api/employees/:id
router.patch('/:id', async (req, res) => {
  try {
    const allowed = ['name', 'department', 'position', 'phone', 'isActive', 'employeeCode'];
    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] =
          key === 'employeeCode'
            ? String(req.body[key]).trim().toUpperCase()
            : typeof req.body[key] === 'string'
              ? req.body[key].trim()
              : req.body[key];
      }
    }

    const employee = await Employee.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!employee) {
      return res.status(404).json({ error: 'الموظف غير موجود' });
    }

    res.json({ message: 'تم تحديث بيانات الموظف', employee });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'كود الموظف مستخدم بالفعل' });
    }
    res.status(500).json({ error: 'فشل في تحديث بيانات الموظف', details: err.message });
  }
});

// DELETE /api/employees/:id
router.delete('/:id', async (req, res) => {
  try {
    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) {
      return res.status(404).json({ error: 'الموظف غير موجود' });
    }

    await Attendance.deleteMany({ employee: employee._id });
    res.json({ message: 'تم حذف الموظف وسجل حضوره بنجاح' });
  } catch (err) {
    res.status(500).json({ error: 'فشل في حذف الموظف', details: err.message });
  }
});

module.exports = router;
