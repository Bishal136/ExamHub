import { Server } from 'socket.io';
import Session from './models/Session.js';
import Question from './models/Question.js';
import User from './models/User.js';
import { getGlobalConfig } from './models/Config.js';

export const initSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: '*', // We can restrict this to process.env.FRONTEND_URL in production
      methods: ['GET', 'POST']
    }
  });

  // Keep track of active timers on the server to avoid memory leaks
  const activeTimers = new Map();

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Join a Session Room
    socket.on('join_session', async ({ sessionId, userId }) => {
      try {
        socket.join(sessionId);
        console.log(`Socket ${socket.id} joined room ${sessionId}`);

        // Fetch current session details
        const session = await Session.findById(sessionId).populate('questionId');
        if (!session) {
          socket.emit('error', { message: 'Session not found' });
          return;
        }

        // Notify room about the new participant or participant list
        io.to(sessionId).emit('session_update', session);

        // If the session has just transitioned to active and we don't have a timer running, set it up
        if (session.status === 'active' && !activeTimers.has(sessionId)) {
          const timeLimitMs = (session.questionId.timeLimit || 60) * 1000;
          
          // Set a timeout to complete the session if time runs out
          const timerId = setTimeout(async () => {
            await forceCompleteSession(sessionId, io);
            activeTimers.delete(sessionId);
          }, timeLimitMs + 5000); // 5 seconds grace period
          
          activeTimers.set(sessionId, timerId);
        }

      } catch (err) {
        socket.emit('error', { message: 'Failed to join session: ' + err.message });
      }
    });

    // Leave a Session Room
    socket.on('leave_session', ({ sessionId }) => {
      socket.leave(sessionId);
      console.log(`Socket ${socket.id} left room ${sessionId}`);
    });

    // Submit Answer
    socket.on('submit_answer', async ({ sessionId, userId, answer }) => {
      try {
        const session = await Session.findById(sessionId).populate('questionId');
        if (!session) {
          socket.emit('error', { message: 'Session not found' });
          return;
        }

        if (session.status !== 'active') {
          socket.emit('error', { message: 'Session is not active' });
          return;
        }

        const studentIdx = session.students.findIndex(s => s.studentId.toString() === userId);
        if (studentIdx === -1) {
          socket.emit('error', { message: 'Student not registered in this session' });
          return;
        }

        // Check if student already submitted
        if (session.students[studentIdx].answer) {
          socket.emit('error', { message: 'Answer already submitted for this session' });
          return;
        }

        const question = session.questionId;
        const isCorrect = answer === question.correctAnswer;
        
        // Calculate time taken (in seconds)
        const startedTime = new Date(session.startedAt).getTime();
        const currentTime = Date.now();
        const timeTaken = Math.max(1, Math.min(question.timeLimit, Math.round((currentTime - startedTime) / 1000)));

        session.students[studentIdx].answer = answer;
        session.students[studentIdx].isCorrect = isCorrect;
        session.students[studentIdx].solvedAt = new Date();
        session.students[studentIdx].timeTaken = timeTaken;

        // Check how many correct answers have already been submitted in this session (excluding current one)
        const correctSolvers = session.students.filter((s, idx) => idx !== studentIdx && s.isCorrect === true);
        const rankIndex = correctSolvers.length; // 0 means 1st correct, 1 means 2nd, etc.

        if (isCorrect) {
          if (rankIndex === 0) session.students[studentIdx].rank = 1;
          else if (rankIndex === 1) session.students[studentIdx].rank = 2;
          else if (rankIndex === 2) session.students[studentIdx].rank = 3;
        }

        await session.save();

        // Check if everyone has submitted
        const allSubmitted = session.students.every(s => s.answer !== '');
        
        if (allSubmitted) {
          // Cancel the timeout timer
          if (activeTimers.has(sessionId)) {
            clearTimeout(activeTimers.get(sessionId));
            activeTimers.delete(sessionId);
          }
          await completeSession(session, io);
        } else {
          // Broadcast session update with the submission (hide details of other users' answers if playing, or send status updates)
          // To keep it fair, we mask answers of others on client side or only send solving status
          io.to(sessionId).emit('session_update', session);
        }

      } catch (err) {
        console.error('Error submitting answer:', err);
        socket.emit('error', { message: 'Submission failed: ' + err.message });
      }
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
    });
  });
};

// Complete session when everyone submitted
const completeSession = async (session, io) => {
  try {
    session.status = 'completed';
    session.completedAt = new Date();

    // Fetch dynamic configurations
    const config = await getGlobalConfig();
    const pts = config.pointsSystem;

    // Award points and update user stats
    for (let student of session.students) {
      let pointsAwarded = pts.participationIncorrect;

      if (student.isCorrect) {
        if (student.rank === 1) pointsAwarded = pts.firstPlace;
        else if (student.rank === 2) pointsAwarded = pts.secondPlace;
        else if (student.rank === 3) pointsAwarded = pts.thirdPlace;
        else pointsAwarded = pts.participationCorrect;

        // Speed bonus if solved within 50% of the question's time limit
        const questionTime = session.questionId.timeLimit || 60;
        if (student.timeTaken <= questionTime / 2) {
          pointsAwarded += pts.speedBonus;
        }
      }

      student.pointsAwarded = pointsAwarded;

      // Update User profile in DB
      const user = await User.findById(student.studentId);
      if (user) {
        user.points += pointsAwarded;
        if (student.isCorrect) {
          user.totalSolved += 1;
        }
        
        // Initialize weekly/monthly if not present
        if (!user.weekly) user.weekly = { points: 0, solved: 0 };
        if (!user.monthly) user.monthly = { points: 0, solved: 0 };

        user.weekly.points += pointsAwarded;
        if (student.isCorrect) user.weekly.solved += 1;

        user.monthly.points += pointsAwarded;
        if (student.isCorrect) user.monthly.solved += 1;

        await user.save();
      }
    }

    await session.save();

    // Broadcast session complete and full results
    io.to(session._id.toString()).emit('session_complete', session);
  } catch (err) {
    console.error('Error completing session:', err);
  }
};

// Force complete when timer expires
const forceCompleteSession = async (sessionId, io) => {
  try {
    const session = await Session.findById(sessionId).populate('questionId');
    if (!session || session.status !== 'active') return;

    // Mark remaining students who haven't submitted as incorrect
    session.students.forEach(student => {
      if (!student.answer) {
        student.answer = '[Timed Out]';
        student.isCorrect = false;
        student.timeTaken = session.questionId.timeLimit;
      }
    });

    await completeSession(session, io);
  } catch (err) {
    console.error('Error force-completing session:', err);
  }
};
