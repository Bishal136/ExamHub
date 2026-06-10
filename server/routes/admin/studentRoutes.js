import express from 'express';
import User from '../../models/User.js';
import Session from '../../models/Session.js';
import { auth } from '../../middleware/auth.js';
import { requireModerator, requireSuperAdmin } from '../../middleware/roleAuth.js';

const router = express.Router();

// ══════════════════════════════════════════════════════════════════════════════
// 1. GET /api/admin/students
//    List all students with search, filters, pagination, and sorting
// ══════════════════════════════════════════════════════════════════════════════
router.get('/', auth, requireModerator, async (req, res) => {
  try {
    const { class: userClass, status, search, page = 1, limit = 10, sortBy = 'points', order = 'desc' } = req.query;

    const query = { role: 'student' };

    // Apply class filter (11th/12th)
    if (userClass && ['11th', '12th'].includes(userClass)) {
      query.class = userClass;
    }

    // Apply status filter (active/suspended/banned)
    if (status && ['active', 'suspended', 'banned'].includes(status)) {
      query.status = status;
    }

    // Apply search filter (name or email)
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    // Pagination
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, parseInt(limit));
    const skip = (pageNum - 1) * limitNum;

    // Sorting
    const sortField = ['points', 'totalSolved', 'createdAt'].includes(sortBy) ? sortBy : 'points';
    const sortOrder = order === 'asc' ? 1 : -1;
    const sort = { [sortField]: sortOrder };

    const students = await User.find(query)
      .select('name email class points totalSolved status createdAt')
      .sort(sort)
      .skip(skip)
      .limit(limitNum);

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      students: students.map(s => ({
        id: s._id,
        name: s.name,
        email: s.email,
        class: s.class,
        points: s.points,
        totalSolved: s.totalSolved,
        status: s.status,
        joinedAt: s.createdAt
      }))
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'শিক্ষার্থীদের তালিকা লোড করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 2. GET /api/admin/students/:id
//    Detailed profile, subject statistics, recent session history, and activity logs
// ══════════════════════════════════════════════════════════════════════════════
router.get('/:id', auth, requireModerator, async (req, res) => {
  try {
    const student = await User.findById(req.params.id).select('-password');
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'শিক্ষার্থীকে খুঁজে পাওয়া যায়নি।'
      });
    }

    // Retrieve last 10 sessions participated in
    const sessions = await Session.find({ 'students.studentId': student._id })
      .populate('questionId')
      .sort({ createdAt: -1 });

    const recentHistory = sessions.slice(0, 10).map(session => {
      const studentData = session.students.find(s => s.studentId.toString() === student._id.toString());
      return {
        sessionId: session._id,
        status: session.status,
        questionTitle: session.questionId?.title || 'Unknown Question',
        subject: session.questionId?.subject || 'N/A',
        chapter: session.questionId?.chapter || 'N/A',
        isCorrect: studentData?.isCorrect || false,
        timeTaken: studentData?.timeTaken || 0,
        pointsAwarded: studentData?.pointsAwarded || 0,
        rank: studentData?.rank || null,
        date: session.completedAt || session.createdAt
      };
    });

    // Compute subject performance analytics
    const subjectStats = {};
    const validSubjects = ['Physics', 'Chemistry', 'Biology', 'Math', 'ICT'];
    
    // Initialize defaults
    validSubjects.forEach(sub => {
      subjectStats[sub] = {
        subject: sub,
        totalPlayed: 0,
        correctCount: 0,
        pointsEarned: 0,
        totalTimeTaken: 0
      };
    });

    sessions.filter(s => s.status === 'completed').forEach(session => {
      if (!session.questionId) return;
      const sub = session.questionId.subject;
      if (!subjectStats[sub]) return;

      const studentData = session.students.find(s => s.studentId.toString() === student._id.toString());
      if (!studentData) return;

      subjectStats[sub].totalPlayed += 1;
      if (studentData.isCorrect) {
        subjectStats[sub].correctCount += 1;
      }
      subjectStats[sub].pointsEarned += studentData.pointsAwarded || 0;
      subjectStats[sub].totalTimeTaken += studentData.timeTaken || 0;
    });

    const performanceStats = Object.values(subjectStats).map(stat => ({
      ...stat,
      accuracy: stat.totalPlayed > 0 ? Math.round((stat.correctCount / stat.totalPlayed) * 100) : 0,
      avgTimeTaken: stat.totalPlayed > 0 ? Math.round(stat.totalTimeTaken / stat.totalPlayed) : 0
    }));

    res.json({
      success: true,
      profile: student,
      performanceStats,
      recentHistory,
      activityLog: student.activityLog || []
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'শিক্ষার্থীর বিস্তারিত ডেটা লোড করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 3. PATCH /api/admin/students/:id/status
//    Update student account status (active/suspended/banned) with logging and notification
// ══════════════════════════════════════════════════════════════════════════════
router.patch('/:id/status', auth, requireModerator, async (req, res) => {
  try {
    const { status, reason } = req.body;

    if (!status || !['active', 'suspended', 'banned'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক স্ট্যাটাস প্রদান করুন (active, suspended, banned)।'
      });
    }

    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'শিক্ষার্থীকে খুঁজে পাওয়া যায়নি।'
      });
    }

    // Only super_admin can lift a ban or issue a ban
    if ((status === 'banned' || student.status === 'banned') && req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'ব্যান সংক্রান্ত পরিবর্তনের জন্য সুপার অ্যাডমিন অনুমতি প্রয়োজন।'
      });
    }

    student.status = status;
    student.isActive = (status === 'active');

    // Add reason to student activity log
    student.activityLog.push({
      action: `Status Update: ${status}`,
      details: {
        reason: reason || 'কোনো কারণ দর্শানো হয়নি',
        updatedBy: req.user.name
      }
    });

    // Pushing persistent notification to the student
    student.notifications.push({
      title: `অ্যাকাউন্ট স্ট্যাটাস পরিবর্তন (${status === 'active' ? 'সক্রিয়' : status === 'suspended' ? 'স্থগিত' : 'নিষিদ্ধ'})`,
      message: `আপনার অ্যাকাউন্ট স্ট্যাটাস পরিবর্তন করা হয়েছে। কারণ: ${reason || 'কোনো কারণ দর্শানো হয়নি'}`,
      type: status === 'active' ? 'success' : 'danger'
    });

    await student.save();

    res.json({
      success: true,
      message: `শিক্ষার্থীর স্ট্যাটাস সফলভাবে "${status}" এ পরিবর্তন করা হয়েছে।`,
      student: {
        id: student._id,
        name: student.name,
        status: student.status,
        isActive: student.isActive
      }
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'স্ট্যাটাস আপডেট করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 4. GET /api/admin/students/:id/sessions
//    Fetch complete session history with date range filtering
// ══════════════════════════════════════════════════════════════════════════════
router.get('/:id/sessions', auth, requireModerator, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const studentId = req.params.id;

    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'শিক্ষার্থীকে খুঁজে পাওয়া যায়নি।'
      });
    }

    const sessionQuery = { 'students.studentId': studentId };

    // Apply date range filters if defined
    if (startDate || endDate) {
      sessionQuery.createdAt = {};
      if (startDate) {
        sessionQuery.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        sessionQuery.createdAt.$lte = new Date(endDate);
      }
    }

    const sessions = await Session.find(sessionQuery)
      .populate('questionId')
      .sort({ createdAt: -1 });

    const sessionHistory = sessions.map(session => {
      const studentData = session.students.find(s => s.studentId.toString() === studentId.toString());
      return {
        sessionId: session._id,
        status: session.status,
        questionTitle: session.questionId?.title || 'Unknown Question',
        subject: session.questionId?.subject || 'N/A',
        chapter: session.questionId?.chapter || 'N/A',
        answer: studentData?.answer || '',
        isCorrect: studentData?.isCorrect,
        timeTaken: studentData?.timeTaken || 0,
        pointsAwarded: studentData?.pointsAwarded || 0,
        rank: studentData?.rank || null,
        date: session.completedAt || session.createdAt
      };
    });

    res.json({
      success: true,
      history: sessionHistory
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'সেশন ইতিহাস লোড করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

export default router;
