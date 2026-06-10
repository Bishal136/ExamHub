import express from 'express';
import { auth } from '../middleware/auth.js';
import { requireSuperAdmin, requireContentAdmin, requireModerator, requireAnyAdmin } from '../middleware/roleAuth.js';
import User from '../models/User.js';
import Question from '../models/Question.js';
import Session from '../models/Session.js';
import Config, { getGlobalConfig } from '../models/Config.js';
import questionAdminRoutes from './admin/questionRoutes.js';
import studentAdminRoutes from './admin/studentRoutes.js';

const router = express.Router();

// 1. Dashboard Overview Stats
router.get('/dashboard/stats', auth, requireAnyAdmin, async (req, res) => {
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

// 2. Sub-routers delegation
router.use('/questions', questionAdminRoutes);
router.use('/students', studentAdminRoutes);

// 4. Session Control
// GET active and waiting sessions (moderator & super_admin)
router.get('/sessions/active', auth, requireModerator, async (req, res) => {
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
router.delete('/sessions/:id', auth, requireModerator, async (req, res) => {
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
router.get('/settings', auth, requireSuperAdmin, async (req, res) => {
  try {
    const config = await getGlobalConfig();
    res.json({ success: true, config });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// PUT Save configurations
router.put('/settings', auth, requireSuperAdmin, async (req, res) => {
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
