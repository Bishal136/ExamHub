import mongoose from 'mongoose';

const SessionSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  students: [{
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    avatar: { type: String, default: 'avatar1' },
    answer: { type: String, default: '' },
    isCorrect: { type: Boolean, default: null },
    solvedAt: { type: Date },
    timeTaken: { type: Number, default: 0 },
    pointsAwarded: { type: Number, default: 0 },
    rank: { type: Number, default: null } // 1, 2, 3 etc.
  }],
  status: { type: String, enum: ['waiting', 'countdown', 'active', 'completed'], default: 'waiting' },
  maxStudents: { type: Number, default: 4 },
  startedAt: { type: Date },
  completedAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

const Session = mongoose.model('Session', SessionSchema);
export default Session;
