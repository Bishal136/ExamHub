import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema({
  title:         { type: String, required: true, trim: true },
  description:   { type: String, required: true, trim: true },
  subject:       { type: String, enum: ['Physics', 'Chemistry', 'Biology', 'Math', 'ICT'], required: true },
  chapter:       { type: String, required: true, trim: true },
  topic:         { type: String, default: 'General', trim: true },
  difficulty:    { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  timeLimit:     { type: Number, default: 60, min: 10, max: 300 }, // seconds
  options:       [{ type: String, required: true }],
  correctAnswer: { type: String, required: true },
  explanation:   { type: String, default: '' },
  tags:          [String],

  // Moderation status flow: draft → review → published → archived | deleted (soft)
  status: {
    type: String,
    enum: ['draft', 'review', 'published', 'archived', 'deleted'],
    default: 'draft'
  },

  // Authoring trail
  createdBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // Usage analytics — incremented by the session engine each time the question is used
  usageCount:  { type: Number, default: 0 },
  successRate: { type: Number, default: 0 }, // 0–100 percentage, updated after sessions

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Auto-update updatedAt on every save
QuestionSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// Index for common admin query patterns
QuestionSchema.index({ subject: 1, status: 1 });
QuestionSchema.index({ createdAt: -1 });
QuestionSchema.index({ usageCount: -1 });

const Question = mongoose.model('Question', QuestionSchema);
export default Question;
