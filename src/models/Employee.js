const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      required: [true, 'كود الموظف مطلوب'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'اسم الموظف مطلوب'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'القسم مطلوب'],
      trim: true,
      default: 'عام',
    },
    position: {
      type: String,
      trim: true,
      default: 'موظف',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Employee', employeeSchema);
