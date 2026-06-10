import express from 'express';
import { auth } from '../middleware/auth.js';
import { isAdmin, authorizeRoles } from '../middleware/adminAuth.js';
import User from '../models/User.js';
import Question from '../models/Question.js';
import Session from '../models/Session.js';
import Config, { getGlobalConfig } from '../models/Config.js';

const router = express.Router();

// 1. Dashboard Overview Stats
router.get('/dashboard/stats', auth, isAdmin, async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'student' });
    const activeStudents = await User.countDocuments({ role: 'student', isActive: true });
    const suspendedStudents = await User.countDocuments({ role: 'student', isActive: false });
    
    const totalQuestions = await Question.countDocuments();
    const draftQuestions = await Question.countDocuments({ status: 'draft' });
    const reviewQuestions = await Question.countDocuments({ status: 'review' });
    const publishedQuestions = await Question.countDocuments({ status: 'published' });

    // Questions by subject
    const questionsBySubject = await Question.aggregate([
      { $group: { _id: '$subject', count: { $sum: 1 } } }
    ]);

    // Sessions count
    const totalSessions = await Session.countDocuments();
    const waitingSessions = await Session.countDocuments({ status: 'waiting' });
    const activeSessions = await Session.countDocuments({ status: 'active' });
    const completedSessions = await Session.countDocuments({ status: 'completed' });

    // Recent activity logs of users
    const recentActivityUsers = await User.find({ 'activityLog.0': { $exists: true } })
      .select('name role activityLog')
      .limit(10);
      
    let activityLogs = [];
    recentActivityUsers.forEach(u => {
      u.activityLog.forEach(log => {
        activityLogs.push({
          userName: u.name,
          role: u.role,
          action: log.action,
          timestamp: log.timestamp,
          details: log.details
        });
      });
    });
    
    // Sort activity logs by newest
    activityLogs = activityLogs.sort((a, b) => b.timestamp - a.timestamp).slice(0, 15);

    // Let's mock or aggregate hard/difficult questions
    // Find questions with low success rate in sessions (completed ones)
    const completedQuizSessions = await Session.find({ status: 'completed' }).populate('questionId');
    const questionStats = {};

    completedQuizSessions.forEach(sess => {
      if (!sess.questionId) return;
      const qId = sess.questionId._id.toString();
      if (!questionStats[qId]) {
        questionStats[qId] = {
          title: sess.questionId.title,
          subject: sess.questionId.subject,
          correct: 0,
          total: 0
        };
      }
      sess.students.forEach(st => {
        questionStats[qId].total++;
        if (st.isCorrect) questionStats[qId].correct++;
      });
    });

    const difficultQuestions = Object.keys(questionStats)
      .map(qId => {
        const stats = questionStats[qId];
        const successRate = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 100;
        return {
          id: qId,
          title: stats.title,
          subject: stats.subject,
          successRate,
          timesUsed: stats.total
        };
      })
      .filter(q => q.successRate < 60)
      .sort((a, b) => a.successRate - b.successRate)
      .slice(0, 5);

    res.json({
      success: true,
      stats: {
        students: { total: totalStudents, active: activeStudents, suspended: suspendedStudents },
        questions: { total: totalQuestions, draft: draftQuestions, review: reviewQuestions, published: publishedQuestions, bySubject: questionsBySubject },
        sessions: { total: totalSessions, waiting: waitingSessions, active: activeSessions, completed: completedSessions },
        difficultQuestions,
        activityLogs
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Stats calculation failed: ' + err.message });
  }
});

// 2. Question Management CRUD
// GET all questions (Admin view - unmasked answers)
router.get('/questions', auth, isAdmin, async (req, res) => {
  try {
    const { subject, difficulty, status } = req.query;
    const filter = {};
    if (subject) filter.subject = subject;
    if (difficulty) filter.difficulty = difficulty;
    if (status) filter.status = status;

    const questions = await Question.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, questions });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// POST Add new question (content_admin & super_admin)
router.post('/questions', auth, authorizeRoles('super_admin', 'content_admin'), async (req, res) => {
  try {
    const { title, description, subject, chapter, topic, difficulty, timeLimit, options, correctAnswer, explanation, status } = req.body;
    
    if (!title || !description || !subject || !chapter || !options || options.length < 2 || !correctAnswer) {
      return res.status(400).json({ success: false, message: 'Missing required question parameters' });
    }

    const newQuestion = new Question({
      title,
      description,
      subject,
      chapter,
      topic: topic || 'General',
      difficulty: difficulty || 'Medium',
      timeLimit: timeLimit || 60,
      options,
      correctAnswer,
      explanation: explanation || '',
      status: status || 'published',
      createdBy: req.user._id
    });

    await newQuestion.save();
    res.status(201).json({ success: true, message: 'Question created successfully', question: newQuestion });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Question creation failed: ' + err.message });
  }
});

// PUT Update question (content_admin & super_admin)
router.put('/questions/:id', auth, authorizeRoles('super_admin', 'content_admin'), async (req, res) => {
  try {
    const { title, description, subject, chapter, topic, difficulty, timeLimit, options, correctAnswer, explanation, status } = req.body;
    
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    if (title) question.title = title;
    if (description) question.description = description;
    if (subject) question.subject = subject;
    if (chapter) question.chapter = chapter;
    if (topic) question.topic = topic;
    if (difficulty) question.difficulty = difficulty;
    if (timeLimit) question.timeLimit = timeLimit;
    if (options) question.options = options;
    if (correctAnswer) question.correctAnswer = correctAnswer;
    if (explanation) question.explanation = explanation;
    if (status) question.status = status;

    await question.save();
    res.json({ success: true, message: 'Question updated successfully', question });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Question update failed: ' + err.message });
  }
});

// DELETE Question (super_admin only)
router.delete('/questions/:id', auth, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }
    res.json({ success: true, message: 'Question deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Question deletion failed: ' + err.message });
  }
});

// PATCH Moderation Question status (moderator, content_admin & super_admin)
router.patch('/questions/:id/status', auth, authorizeRoles('super_admin', 'content_admin', 'moderator'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['draft', 'review', 'published'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }
    
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }
    
    question.status = status;
    await question.save();
    res.json({ success: true, message: `Question status updated to ${status}`, question });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Status update failed: ' + err.message });
  }
});

// 3. Student Management
// GET all students (moderators & super_admins)
router.get('/students', auth, authorizeRoles('super_admin', 'moderator'), async (req, res) => {
  try {
    const students = await User.find({ role: 'student' }).select('-password').sort({ points: -1 });
    res.json({ success: true, students });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// PATCH Student status - Suspend/Activate (super_admin & moderator)
router.patch('/students/:id/status', auth, authorizeRoles('super_admin', 'moderator'), async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive must be a boolean' });
    }
    
    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student user not found' });
    }
    
    student.isActive = isActive;
    
    // Log activity
    student.activityLog.push({
      action: isActive ? 'Account Activated' : 'Account Suspended',
      details: { updatedBy: req.user.name }
    });
    
    await student.save();
    res.json({ success: true, message: `Student account ${isActive ? 'activated' : 'suspended'} successfully`, student });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Status change failed: ' + err.message });
  }
});

// POST Adjust student points manually (super_admin only)
router.post('/students/:id/points', auth, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const { points, reason } = req.body;
    if (typeof points !== 'number') {
      return res.status(400).json({ success: false, message: 'Points value must be a number' });
    }
    
    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student user not found' });
    }
    
    student.points = Math.max(0, student.points + points);
    
    // Log activity
    student.activityLog.push({
      action: 'Points Adjusted Manually',
      details: { pointsAdjusted: points, reason: reason || 'N/A', updatedBy: req.user.name }
    });
    
    await student.save();
    res.json({ success: true, message: `Successfully adjusted points by ${points}`, student });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Points adjustment failed: ' + err.message });
  }
});

// PATCH Reset Student password (super_admin only)
router.patch('/students/:id/reset-password', auth, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student user not found' });
    }
    
    student.password = 'password123'; // will be hashed by User pre-save hook
    student.activityLog.push({
      action: 'Password Reset by Admin',
      details: { updatedBy: req.user.name }
    });
    
    await student.save();
    res.json({ success: true, message: 'Student password reset to default: password123' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Password reset failed: ' + err.message });
  }
});

// 4. Session Control
// GET active and waiting sessions (moderator & super_admin)
router.get('/sessions/active', auth, authorizeRoles('super_admin', 'moderator'), async (req, res) => {
  try {
    const sessions = await Session.find({ status: { $in: ['waiting', 'active'] } })
      .populate('questionId')
      .sort({ createdAt: -1 });
    res.json({ success: true, sessions });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// DELETE Force close/cancel session (super_admin & moderator)
router.delete('/sessions/:id', auth, authorizeRoles('super_admin', 'moderator'), async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    
    // Update status to complete or delete it
    session.status = 'completed';
    session.completedAt = new Date();
    
    // Mark unfinished students as timed out/incorrect
    session.students.forEach(st => {
      if (!st.answer) {
        st.answer = '[Force Closed]';
        st.isCorrect = false;
      }
    });
    
    await session.save();
    res.json({ success: true, message: 'Session force closed successfully', session });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to close session: ' + err.message });
  }
});

// 5. System Settings Configuration (super_admin only)
// GET configurations
router.get('/settings', auth, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const config = await getGlobalConfig();
    res.json({ success: true, config });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// PUT Save configurations
router.put('/settings', auth, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const { pointsSystem, sessionDefaults, features } = req.body;
    
    const config = await getGlobalConfig();
    
    if (pointsSystem) config.pointsSystem = { ...config.pointsSystem, ...pointsSystem };
    if (sessionDefaults) config.sessionDefaults = { ...config.sessionDefaults, ...sessionDefaults };
    if (features) config.features = { ...config.features, ...features };
    
    await config.save();
    res.json({ success: true, message: 'System configurations updated successfully', config });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Settings update failed: ' + err.message });
  }
});

export default router;
