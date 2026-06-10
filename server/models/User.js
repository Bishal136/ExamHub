import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  class: { type: String, enum: ['11th', '12th'], default: '11th' },
  group: { type: String, default: 'Science' },
  points: { type: Number, default: 0 },
  totalSolved: { type: Number, default: 0 },
  avatar: { type: String, default: 'avatar1' },
  avatarUrl: { type: String, default: '' },
  role: { type: String, enum: ['student', 'admin', 'super_admin', 'content_admin', 'moderator'], default: 'student' },
  status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active' },
  isActive: { type: Boolean, default: true },
  notifications: [{
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, default: 'info' }, // 'info', 'warning', 'success', 'danger'
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
  }],
  activityLog: [{
    action: { type: String },
    timestamp: { type: Date, default: Date.now },
    details: { type: mongoose.Schema.Types.Mixed }
  }],
  weekly: {
    points: { type: Number, default: 0 },
    solved: { type: Number, default: 0 }
  },
  monthly: {
    points: { type: Number, default: 0 },
    solved: { type: Number, default: 0 }
  },
  createdAt: { type: Date, default: Date.now }
});

// Hash password before saving
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', UserSchema);
export default User;
