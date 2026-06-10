import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  subject: { type: String, enum: ['Physics', 'Chemistry', 'Biology', 'Math', 'ICT'], required: true },
  chapter: { type: String, required: true },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  timeLimit: { type: Number, default: 60 }, // seconds
  options: [{ type: String, required: true }],
  correctAnswer: { type: String, required: true },
  topic: { type: String, default: 'General' },
  status: { type: String, enum: ['draft', 'review', 'published'], default: 'published' },
  explanation: { type: String, default: '' },
  tags: [String],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});

const Question = mongoose.model('Question', QuestionSchema);
export default Question;
