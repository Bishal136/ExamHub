import express from 'express';
import Session from '../models/Session.js';
import Question from '../models/Question.js';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';
import { processAnswerSubmission } from '../socket.js';

const router = express.Router();

// ══════════════════════════════════════════════════════════════════════════════
// 1. POST /api/rooms/join
//    Find an existing waiting room for this subject/difficulty, or create a new one
// ══════════════════════════════════════════════════════════════════════════════
router.post('/join', auth, async (req, res) => {
  try {
    const { subject, difficulty } = req.body;
    const userId = req.user._id;
    const userName = req.user.name;
    const userAvatar = req.user.avatar;

    if (!subject) {
      return res.status(400).json({
        success: false,
        message: 'কুইজের বিষয় (subject) প্রদান করা আবশ্যক।'
      });
    }

    // Check if user is already in a waiting, countdown or active session
    const activeSession = await Session.findOne({
      status: { $in: ['waiting', 'countdown', 'active'] },
      'students.studentId': userId
    }).populate('questionId');

    if (activeSession) {
      return res.json({
        success: true,
        message: 'আপনি ইতিমধ্যে একটি সক্রিয় ম্যাচে যুক্ত আছেন।',
        roomId: activeSession._id,
        status: activeSession.status,
        currentPlayers: activeSession.students.length,
        session: activeSession
      });
    }

    // Find questions for the specified subject/difficulty to join a matched room
    const matchingQuestions = await Question.find({
      subject,
      ...(difficulty && { difficulty }),
      status: 'published'
    }).select('_id');

    const questionIds = matchingQuestions.map(q => q._id);

    // Find any room that is waiting and has matching questions
    let waitingSession = await Session.findOne({
      status: 'waiting',
      questionId: { $in: questionIds },
      'students.length': { $lt: 4 }
    }).populate('questionId');

    if (waitingSession) {
      // Add student to the waiting room
      const isAlreadyIn = waitingSession.students.some(s => s.studentId.toString() === userId.toString());
      if (!isAlreadyIn) {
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
        await waitingSession.save();
      }

      return res.json({
        success: true,
        message: 'সফলভাবে অপেক্ষার রুমে যুক্ত হয়েছেন।',
        roomId: waitingSession._id,
        status: waitingSession.status,
        currentPlayers: waitingSession.students.length,
        session: waitingSession
      });
    }

    // If no waiting room found, create a new one with a random matching question
    if (matchingQuestions.length === 0) {
      return res.status(404).json({
        success: false,
        message: `দুঃখিত, এই বিষয়ের জন্য কোনো প্রকাশিত প্রশ্ন খুঁজে পাওয়া যায়নি।`
      });
    }

    const randomQuestionIdx = Math.floor(Math.random() * matchingQuestions.length);
    const selectedQuestionId = matchingQuestions[randomQuestionIdx]._id;

    const newSession = new Session({
      questionId: selectedQuestionId,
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
    const populatedNewSession = await Session.findById(newSession._id).populate('questionId');

    res.status(201).json({
      success: true,
      message: 'নতুন রুম তৈরি করা হয়েছে। অন্যান্য খেলোয়াড়দের জন্য অপেক্ষা করা হচ্ছে...',
      roomId: newSession._id,
      status: newSession.status,
      currentPlayers: 1,
      session: populatedNewSession
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'ম্যাচমেকিং ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 2. GET /api/rooms/:roomId
//    Fetch current room status, participants list, and question metadata
// ══════════════════════════════════════════════════════════════════════════════
router.get('/:roomId', auth, async (req, res) => {
  try {
    const session = await Session.findById(req.params.roomId).populate('questionId');
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'রুমটি খুঁজে পাওয়া যায়নি।'
      });
    }

    // Security check: Hide correct answer if session is waiting, countdown or active
    const responseSession = session.toObject();
    if (['waiting', 'countdown', 'active'].includes(session.status) && responseSession.questionId) {
      delete responseSession.questionId.correctAnswer;
    }

    res.json({
      success: true,
      session: responseSession
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'রুমের তথ্য লোড করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 3. POST /api/rooms/:roomId/submit
//    Submit answer via REST API (delegates logic to Socket.io handler)
// ══════════════════════════════════════════════════════════════════════════════
router.post('/:roomId/submit', auth, async (req, res) => {
  try {
    const { answer } = req.body;
    const userId = req.user._id;
    const io = req.app.get('io');

    if (!answer) {
      return res.status(400).json({
        success: false,
        message: 'উত্তর প্রদান করা আবশ্যক।'
      });
    }

    if (!io) {
      return res.status(500).json({
        success: false,
        message: 'সকেট ইঞ্জিন সচল নেই।'
      });
    }

    const result = await processAnswerSubmission(req.params.roomId, userId, answer, io);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }

    res.json({
      success: true,
      correct: result.isCorrect,
      position: result.rank,
      points: result.pointsAwarded
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'উত্তর সাবমিট করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 4. POST /api/rooms/:roomId/leave
//    Voluntarily leave the room
// ══════════════════════════════════════════════════════════════════════════════
router.post('/:roomId/leave', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user._id;
    const io = req.app.get('io');

    const session = await Session.findById(roomId).populate('questionId');
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'রুম খুঁজে পাওয়া যায়নি।'
      });
    }

    const isMember = session.students.some(s => s.studentId.toString() === userId.toString());
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'আপনি এই রুমের সদস্য নন।'
      });
    }

    // Re-use logic for leaving depending on status
    if (['waiting', 'countdown'].includes(session.status)) {
      session.students = session.students.filter(s => s.studentId.toString() !== userId.toString());

      if (session.students.length === 0) {
        await Session.findByIdAndDelete(roomId);
      } else {
        if (session.status === 'countdown' && session.students.length < 2) {
          session.status = 'waiting';
        }
        await session.save();
      }

      if (io) {
        io.to(roomId).emit('player_left', { playerName: req.user.name, remainingPlayers: session.students.length });
        const fresh = await Session.findById(roomId).populate('questionId');
        io.to(roomId).emit('session_update', fresh);
      }
    } else if (session.status === 'active') {
      // ── FIX: Don't remove — mark as [Left] so every() stays valid ──────────
      const studentIdx = session.students.findIndex(s => s.studentId.toString() === userId.toString());
      if (studentIdx !== -1 && !session.students[studentIdx].answer) {
        session.students[studentIdx].answer    = '[Left]';
        session.students[studentIdx].isCorrect = false;
        session.students[studentIdx].timeTaken = session.questionId?.timeLimit || 60;
        await session.save();
      }

      if (io) {
        io.to(roomId).emit('player_left', {
          playerName: req.user.name,
          remainingPlayers: session.students.filter(s => !['[Left]', '[Disconnected]'].includes(s.answer)).length
        });



        const fresh = await Session.findById(roomId).populate('questionId');
        if (fresh) io.to(roomId).emit('session_update', fresh);
      }
    }

    res.json({
      success: true,
      message: 'আপনি সফলভাবে রুম ত্যাগ করেছেন।'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'রুম ত্যাগ করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 5. GET /api/rooms/:roomId/results
//    Retrieve kuis standings, correct solution, and explanation
// ══════════════════════════════════════════════════════════════════════════════
router.get('/:roomId/results', auth, async (req, res) => {
  try {
    const session = await Session.findById(req.params.roomId).populate('questionId');
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'রুমটি খুঁজে পাওয়া যায়নি।'
      });
    }

    if (session.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'ম্যাচটি এখনও শেষ হয়নি।'
      });
    }

    res.json({
      success: true,
      rankings: session.students,
      correctAnswer: session.questionId?.correctAnswer,
      explanation: session.questionId?.explanation || 'কোনো ব্যাখ্যা দেওয়া হয়নি।'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'ফলাফল লোড করতে ব্যর্থ হয়েছে: ' + err.message
    });
  }
});

export default router;
