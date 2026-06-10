import { Server } from 'socket.io';
import Session from './models/Session.js';
import Question from './models/Question.js';
import User from './models/User.js';
import { getGlobalConfig } from './models/Config.js';

// Global maps to track session-specific timers and user connections
const activeTimers = new Map();         // sessionId -> setInterval for active question timer
const countdownIntervals = new Map();  // sessionId -> setInterval for countdown
const disconnectTimeouts = new Map();  // studentId -> setTimeout for grace period
const socketUserMap = new Map();       // socket.id -> { userId, sessionId, userName }

export const initSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected to socket: ${socket.id}`);

    // ─── 1. JOIN SESSION ROOM ───────────────────────────────────────────────
    socket.on('join_session', async ({ sessionId, userId }) => {
      try {
        if (!sessionId || !userId) {
          socket.emit('error', { message: 'সেশন আইডি এবং ইউজার আইডি প্রয়োজন।' });
          return;
        }

        const session = await Session.findById(sessionId).populate('questionId');
        if (!session) {
          socket.emit('error', { message: 'সেশন খুঁজে পাওয়া যায়নি।' });
          return;
        }

        const student = session.students.find(s => s.studentId.toString() === userId.toString());
        if (!student) {
          socket.emit('error', { message: 'আপনি এই সেশনের সদস্য নন।' });
          return;
        }

        socket.join(sessionId);
        socketUserMap.set(socket.id, { userId, sessionId, userName: student.name });

        console.log(`Student ${student.name} (${userId}) joined socket room ${sessionId}`);

        // Handle reconnection if the user was in a disconnected grace period
        if (disconnectTimeouts.has(userId.toString())) {
          console.log(`Student ${student.name} reconnected within grace period.`);
          clearTimeout(disconnectTimeouts.get(userId.toString()));
          disconnectTimeouts.delete(userId.toString());
          
          // Broadcast reconnection to others in the room
          io.to(sessionId).emit('player_reconnected', { studentId: userId, name: student.name });
        }

        // Broadcast player joined status
        io.to(sessionId).emit('player_joined', {
          playerName: student.name,
          totalPlayers: session.students.length,
          session
        });

        // Always send full session update
        io.to(sessionId).emit('session_update', session);

        // Check if we should trigger countdown (2+ students and currently in waiting status)
        if (session.status === 'waiting' && session.students.length >= 2) {
          await startCountdown(sessionId, io);
        }

      } catch (err) {
        socket.emit('error', { message: 'সেশনে যুক্ত হতে ব্যর্থ হয়েছে: ' + err.message });
      }
    });

    // ─── 2. LEAVE SESSION ROOM ──────────────────────────────────────────────
    socket.on('leave_session', async ({ sessionId }) => {
      try {
        const userInfo = socketUserMap.get(socket.id);
        if (!userInfo) return;

        const { userId, userName } = userInfo;
        socket.leave(sessionId);
        socketUserMap.delete(socket.id);

        console.log(`Student ${userName} voluntarily left room ${sessionId}`);

        const session = await Session.findById(sessionId).populate('questionId');
        if (!session) return;

        if (session.status === 'waiting' || session.status === 'countdown') {
          // Pre-game: safe to fully remove the student
          session.students = session.students.filter(s => s.studentId.toString() !== userId.toString());

          if (session.students.length === 0) {
            await Session.findByIdAndDelete(sessionId);
            cleanupSessionTimers(sessionId);
          } else {
            if (session.status === 'countdown' && session.students.length < 2) {
              session.status = 'waiting';
              cleanupCountdown(sessionId);
              io.to(sessionId).emit('error', { message: 'পর্যাপ্ত প্রতিযোগী না থাকায় কাউন্টডাউন বাতিল হয়েছে।' });
            }
            await session.save();
            const updatedSession = await Session.findById(sessionId).populate('questionId');
            io.to(sessionId).emit('player_left', { playerName: userName, remainingPlayers: session.students.length });
            io.to(sessionId).emit('session_update', updatedSession);
          }

        } else if (session.status === 'active') {
          // ── FIX: Never remove a player during active session ──────────────
          // Mark them as forfeited so every() check still covers all original players.
          const studentIdx = session.students.findIndex(s => s.studentId.toString() === userId.toString());
          if (studentIdx !== -1 && !session.students[studentIdx].answer) {
            session.students[studentIdx].answer    = '[Left]';
            session.students[studentIdx].isCorrect = false;
            session.students[studentIdx].timeTaken = session.questionId?.timeLimit || 60;
            await session.save();
          }

          io.to(sessionId).emit('player_left', { playerName: userName, remainingPlayers: session.students.filter(s => s.answer !== '[Left]' && s.answer !== '[Disconnected]').length });

          // If all remaining players have now answered/forfeited, complete the session
          const allDone = session.students.every(s => s.answer !== '');
          if (allDone) {
            cleanupActiveTimer(sessionId);
            await completeSession(session, io);
          } else {
            const updatedSession = await Session.findById(sessionId).populate('questionId');
            io.to(sessionId).emit('session_update', updatedSession);
          }
        }
      } catch (err) {
        console.error('Error in leave_session socket event:', err);
      }
    });

    // ─── 3. SUBMIT ANSWER ────────────────────────────────────────────────────
    socket.on('submit_answer', async ({ sessionId, userId, answer }) => {
      try {
        const result = await processAnswerSubmission(sessionId, userId, answer, io);
        if (result.success) {
          socket.emit('answer_result', {
            correct: result.isCorrect,
            position: result.rank,
            points: result.pointsAwarded
          });
        } else {
          socket.emit('error', { message: result.message });
        }
      } catch (err) {
        socket.emit('error', { message: 'উত্তর সাবমিট করতে ত্রুটি হয়েছে: ' + err.message });
      }
    });

    // ─── 4. DISCONNECT / GRACE PERIOD ────────────────────────────────────────
    socket.on('disconnect', async () => {
      const userInfo = socketUserMap.get(socket.id);
      if (!userInfo) return;

      const { userId, sessionId, userName } = userInfo;
      socketUserMap.delete(socket.id);
      console.log(`Socket disconnected: ${socket.id} (Student: ${userName})`);

      const session = await Session.findById(sessionId);
      if (!session) return;

      // Only apply grace period for waiting, countdown, or active states
      if (['waiting', 'countdown', 'active'].includes(session.status)) {
        // Broadcast disconnection alert to other students
        io.to(sessionId).emit('player_disconnected', { studentId: userId, name: userName });

        // Start 30-second grace period timeout
        const timeoutId = setTimeout(async () => {
          try {
            console.log(`Grace period expired for Student: ${userName} (${userId})`);
            disconnectTimeouts.delete(userId.toString());

            const freshSession = await Session.findById(sessionId).populate('questionId');
            if (!freshSession) return;

            if (freshSession.status === 'waiting' || freshSession.status === 'countdown') {
              // Pre-game: safe to fully remove the student
              freshSession.students = freshSession.students.filter(s => s.studentId.toString() !== userId.toString());

              if (freshSession.students.length === 0) {
                await Session.findByIdAndDelete(sessionId);
                cleanupSessionTimers(sessionId);
                return;
              }

              if (freshSession.status === 'countdown' && freshSession.students.length < 2) {
                freshSession.status = 'waiting';
                cleanupCountdown(sessionId);
                io.to(sessionId).emit('error', { message: 'পর্যাপ্ত প্রতিযোগী না থাকায় কাউন্টডাউন বাতিল হয়েছে।' });
              }

              await freshSession.save();
              const populated = await Session.findById(sessionId).populate('questionId');
              io.to(sessionId).emit('player_left', { playerName: userName, remainingPlayers: freshSession.students.length });
              io.to(sessionId).emit('session_update', populated);

            } else if (freshSession.status === 'active') {
              // ── FIX: Don't remove — auto-submit [Disconnected] so every() stays valid ──
              const studentIdx = freshSession.students.findIndex(s => s.studentId.toString() === userId.toString());
              if (studentIdx !== -1 && !freshSession.students[studentIdx].answer) {
                freshSession.students[studentIdx].answer    = '[Disconnected]';
                freshSession.students[studentIdx].isCorrect = false;
                freshSession.students[studentIdx].timeTaken = freshSession.questionId?.timeLimit || 60;
                await freshSession.save();
              }

              io.to(sessionId).emit('player_left', {
                playerName: userName,
                remainingPlayers: freshSession.students.filter(s => !['[Left]', '[Disconnected]'].includes(s.answer)).length
              });

              // Check if all players have now answered / forfeited
              const allDone = freshSession.students.every(s => s.answer !== '');
              if (allDone) {
                cleanupActiveTimer(sessionId);
                await completeSession(freshSession, io);
              } else {
                const populated = await Session.findById(sessionId).populate('questionId');
                io.to(sessionId).emit('session_update', populated);
              }
            }

          } catch (err) {
            console.error('Error handling grace period expiry:', err);
          }
        }, 30000); // 30 seconds

        disconnectTimeouts.set(userId.toString(), timeoutId);
      }
    });
  });

  return io;
};

// ─── START COUNTDOWN SEQUENCE ────────────────────────────────────────────────
const startCountdown = async (sessionId, io) => {
  try {
    const session = await Session.findById(sessionId);
    if (!session || session.status !== 'waiting') return;

    session.status = 'countdown';
    await session.save();

    let count = 5;
    io.to(sessionId).emit('countdown_started', { countdown: count });
    io.to(sessionId).emit('session_update', session);

    cleanupCountdown(sessionId);

    const intervalId = setInterval(async () => {
      count--;
      if (count > 0) {
        io.to(sessionId).emit('countdown_tick', { countdown: count });
      } else {
        clearInterval(intervalId);
        countdownIntervals.delete(sessionId);
        await startActiveSession(sessionId, io);
      }
    }, 1000);

    countdownIntervals.set(sessionId, intervalId);
  } catch (err) {
    console.error('Error starting countdown:', err);
  }
};

// ─── START ACTIVE SESSION ────────────────────────────────────────────────────
const startActiveSession = async (sessionId, io) => {
  try {
    const session = await Session.findById(sessionId).populate('questionId');
    if (!session || session.status !== 'countdown') return;

    session.status = 'active';
    session.startedAt = new Date();
    await session.save();

    // Mask correct answer when sending question to clients
    const maskedQuestion = {
      _id: session.questionId._id,
      title: session.questionId.title,
      description: session.questionId.description,
      subject: session.questionId.subject,
      chapter: session.questionId.chapter,
      difficulty: session.questionId.difficulty,
      options: session.questionId.options,
      timeLimit: session.questionId.timeLimit
    };

    io.to(sessionId).emit('question_revealed', { question: maskedQuestion });
    io.to(sessionId).emit('session_update', session);

    // Setup server sync timer loop
    const maxTime = session.questionId.timeLimit || 60;
    let timeLeft = maxTime;

    cleanupActiveTimer(sessionId);

    const intervalId = setInterval(async () => {
      timeLeft--;
      io.to(sessionId).emit('timer_sync', { timeLeft });

      if (timeLeft <= 0) {
        clearInterval(intervalId);
        activeTimers.delete(sessionId);
        await forceCompleteSession(sessionId, io);
      }
    }, 1000);

    activeTimers.set(sessionId, intervalId);
  } catch (err) {
    console.error('Error activating session:', err);
  }
};

// ─── PROCESS ANSWER SUBMISSION ────────────────────────────────────────────────
export const processAnswerSubmission = async (sessionId, userId, answer, io) => {
  try {
    const session = await Session.findById(sessionId).populate('questionId');
    if (!session) {
      return { success: false, message: 'সেশন খুঁজে পাওয়া যায়নি।' };
    }

    if (session.status !== 'active') {
      return { success: false, message: 'সেশনটি বর্তমানে সক্রিয় নয়।' };
    }

    const studentIdx = session.students.findIndex(s => s.studentId.toString() === userId.toString());
    if (studentIdx === -1) {
      return { success: false, message: 'আপনি এই সেশনের কুইজে নিবন্ধিত নন।' };
    }

    // Check if student already submitted
    if (session.students[studentIdx].answer) {
      return { success: false, message: 'আপনি ইতিমধ্যে উত্তর সাবমিট করেছেন।' };
    }

    const question = session.questionId;
    const isCorrect = answer === question.correctAnswer;
    
    // Calculate time taken
    const startTime = new Date(session.startedAt).getTime();
    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const timeTaken = Math.max(1, Math.min(question.timeLimit, elapsed));

    session.students[studentIdx].answer = answer;
    session.students[studentIdx].isCorrect = isCorrect;
    session.students[studentIdx].solvedAt = new Date();
    session.students[studentIdx].timeTaken = timeTaken;

    // Calculate position/rank if correct
    if (isCorrect) {
      const correctSolversCount = session.students.filter(s => s.isCorrect === true).length;
      session.students[studentIdx].rank = correctSolversCount; // 1st, 2nd, etc.
    }

    await session.save();

    // Emit event that student finished
    io.to(sessionId).emit('player_finished', {
      playerName: session.students[studentIdx].name,
      position: session.students[studentIdx].rank
    });

    // Check if all active students have submitted
    const allSubmitted = session.students.every(s => s.answer !== '');
    if (allSubmitted) {
      cleanupActiveTimer(sessionId);
      await completeSession(session, io);
    } else {
      io.to(sessionId).emit('session_update', session);
    }

    return {
      success: true,
      isCorrect,
      rank: session.students[studentIdx].rank,
      pointsAwarded: 0 // Will be finalized during completion
    };

  } catch (err) {
    return { success: false, message: 'সাবমিট ব্যর্থ হয়েছে: ' + err.message };
  }
};

// ─── COMPLETE SESSION ─────────────────────────────────────────────────────────
const completeSession = async (session, io) => {
  try {
    session.status = 'completed';
    session.completedAt = new Date();

    const config = await getGlobalConfig();
    const pts = config.pointsSystem;

    // Award points and save updates
    for (let student of session.students) {
      let pointsAwarded = pts.participationIncorrect || 10;

      if (student.isCorrect) {
        if (student.rank === 1) pointsAwarded = pts.firstPlace || 100;
        else if (student.rank === 2) pointsAwarded = pts.secondPlace || 70;
        else if (student.rank === 3) pointsAwarded = pts.thirdPlace || 50;
        else pointsAwarded = pts.participationCorrect || 30;

        // Speed bonus if solved in less than half of time limit
        const limit = session.questionId.timeLimit || 60;
        if (student.timeTaken <= limit / 2) {
          pointsAwarded += pts.speedBonus || 20;
        }
      }

      student.pointsAwarded = pointsAwarded;

      // Update User profile statistics
      const user = await User.findById(student.studentId);
      if (user) {
        user.points += pointsAwarded;
        if (student.isCorrect) {
          user.totalSolved += 1;
        }
        await user.save();
      }
    }

    // Increment question usage details
    const question = await Question.findById(session.questionId._id);
    if (question) {
      question.usageCount += 1;
      const totalSessionSolves = session.students.length;
      const correctSolves = session.students.filter(s => s.isCorrect).length;
      const sessionSuccessRate = totalSessionSolves > 0 ? (correctSolves / totalSessionSolves) * 100 : 0;
      question.successRate = question.usageCount === 1 
        ? sessionSuccessRate 
        : Math.round((question.successRate + sessionSuccessRate) / 2);
      await question.save();
    }

    await session.save();

    // Broadcast completion to all participants
    io.to(session._id.toString()).emit('room_ended', { session });
    io.to(session._id.toString()).emit('session_complete', session);
  } catch (err) {
    console.error('Error completing session:', err);
  }
};

// ─── FORCE COMPLETE ON TIMER EXPIRY ──────────────────────────────────────────
const forceCompleteSession = async (sessionId, io) => {
  try {
    const session = await Session.findById(sessionId).populate('questionId');
    if (!session || session.status !== 'active') return;

    // Auto-submit unanswered
    session.students.forEach(student => {
      if (!student.answer) {
        student.answer = '[Timed Out]';
        student.isCorrect = false;
        student.timeTaken = session.questionId.timeLimit || 60;
      }
    });

    await completeSession(session, io);
  } catch (err) {
    console.error('Error force completing session:', err);
  }
};

// ─── END SESSION EARLY (MIN PLAYERS < 2) ──────────────────────────────────────
const endSessionEarly = async (session, io) => {
  try {
    session.status = 'completed';
    session.completedAt = new Date();

    const lastRemaining = session.students[0];
    if (lastRemaining) {
      // Award 1st place and 100 points
      lastRemaining.rank = 1;
      lastRemaining.pointsAwarded = 100;
      
      const user = await User.findById(lastRemaining.studentId);
      if (user) {
        user.points += 100;
        await user.save();
      }
    }

    await session.save();
    io.to(session._id.toString()).emit('error', { message: 'পর্যাপ্ত খেলোয়াড় না থাকায় ম্যাচটি সময়ের পূর্বে বন্ধ হয়েছে।' });
    io.to(session._id.toString()).emit('room_ended', { session });
    io.to(session._id.toString()).emit('session_complete', session);
  } catch (err) {
    console.error('Error ending session early:', err);
  }
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const cleanupCountdown = (sessionId) => {
  if (countdownIntervals.has(sessionId)) {
    clearInterval(countdownIntervals.get(sessionId));
    countdownIntervals.delete(sessionId);
  }
};

const cleanupActiveTimer = (sessionId) => {
  if (activeTimers.has(sessionId)) {
    clearInterval(activeTimers.get(sessionId));
    activeTimers.delete(sessionId);
  }
};

const cleanupSessionTimers = (sessionId) => {
  cleanupCountdown(sessionId);
  cleanupActiveTimer(sessionId);
};
