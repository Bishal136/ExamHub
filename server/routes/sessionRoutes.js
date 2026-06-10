import express from 'express';
import Session from '../models/Session.js';
import Question from '../models/Question.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Get active sessions
router.get('/active', auth, async (req, res) => {
  try {
    const sessions = await Session.find({ status: { $in: ['waiting', 'active'] } })
      .populate('questionId', '-correctAnswer')
      .sort({ createdAt: -1 });
    res.json({ success: true, sessions });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Get detailed session by ID
router.get('/:sessionId', auth, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId)
      .populate('questionId'); // We'll want correct answer details for results
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    
    res.json({ success: true, session });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Join or Create Session (Matchmaking)
router.post('/matchmake', auth, async (req, res) => {
  try {
    const { subject } = req.body;
    const userId = req.user._id;
    const userName = req.user.name;
    const userAvatar = req.user.avatar;
    
    // 1. Check if user is already in a waiting or active session
    const activeUserSession = await Session.findOne({
      status: { $in: ['waiting', 'active'] },
      'students.studentId': userId
    }).populate('questionId');
    
    if (activeUserSession) {
      return res.json({
        success: true,
        message: 'Already in an active session',
        session: activeUserSession
      });
    }
    
    // 2. Find a waiting session (with status='waiting' and students list < maxStudents)
    // Optionally filter by subject if the user requested a specific subject
    let query = { status: 'waiting' };
    
    let waitingSession = null;
    
    if (subject) {
      // Find questions of this subject
      const subjectQuestions = await Question.find({ subject }).select('_id');
      const questionIds = subjectQuestions.map(q => q._id);
      query.questionId = { $in: questionIds };
      
      waitingSession = await Session.findOne(query).populate('questionId');
    } else {
      waitingSession = await Session.findOne(query).populate('questionId');
    }
    
    if (waitingSession) {
      // Join the session
      // Check if user is already in students array (safeguard)
      const isRegistered = waitingSession.students.some(s => s.studentId.toString() === userId.toString());
      
      if (!isRegistered) {
        waitingSession.students.push({
          studentId: userId,
          name: userName,
          avatar: userAvatar,
          answer: '',
          isCorrect: null,
          solvedAt: null,
          timeTaken: 0,
          pointsAwarded: 0,
          rank: null
        });
        
        // If slots are filled (4 students), start the session
        if (waitingSession.students.length >= waitingSession.maxStudents) {
          waitingSession.status = 'active';
          waitingSession.startedAt = new Date();
        }
        
        await waitingSession.save();
      }
      
      return res.json({
        success: true,
        message: waitingSession.status === 'active' ? 'Match found! Room is now active.' : 'Joined waiting room.',
        session: waitingSession
      });
    } else {
      // 3. Create a new session since no waiting session is available
      // Select a random question (filtered by subject if provided)
      let qQuery = {};
      if (subject) qQuery.subject = subject;
      
      const questionsCount = await Question.countDocuments(qQuery);
      if (questionsCount === 0) {
        return res.status(404).json({
          success: false,
          message: `No questions available for ${subject || 'all subjects'}. Please contact administrator.`
        });
      }
      
      const randomIdx = Math.floor(Math.random() * questionsCount);
      const selectedQuestion = await Question.findOne(qQuery).skip(randomIdx);
      
      const newSession = new Session({
        questionId: selectedQuestion._id,
        status: 'waiting',
        maxStudents: 4,
        students: [{
          studentId: userId,
          name: userName,
          avatar: userAvatar,
          answer: '',
          isCorrect: null,
          solvedAt: null,
          timeTaken: 0,
          pointsAwarded: 0,
          rank: null
        }]
      });
      
      await newSession.save();
      
      // Populate question for frontend
      const populatedSession = await Session.findById(newSession._id).populate('questionId');
      
      return res.status(201).json({
        success: true,
        message: 'New room created. Waiting for other solvers...',
        session: populatedSession
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Leave a waiting session
router.post('/leave/:sessionId', auth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user._id;
    
    const session = await Session.findById(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    
    if (session.status !== 'waiting') {
      return res.status(400).json({ success: false, message: 'Cannot leave an active or completed session' });
    }
    
    session.students = session.students.filter(s => s.studentId.toString() !== userId.toString());
    
    // If no students left, delete the session
    if (session.students.length === 0) {
      await Session.findByIdAndDelete(sessionId);
      return res.json({ success: true, message: 'Left session, room deleted since it was empty' });
    } else {
      await session.save();
    }
    
    res.json({ success: true, message: 'Successfully left the room', session });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

export default router;
