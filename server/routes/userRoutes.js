import express from 'express';
import User from '../models/User.js';
import Session from '../models/Session.js';
import { auth } from '../middleware/auth.js';
import upload from '../middleware/upload.js';
import { uploadToCloudinary } from '../config/cloudinary.js';

const router = express.Router();

// Upload Profile Picture (Avatar)
router.post('/upload-avatar', auth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const localPath = req.file.path;
    
    // Attempt to upload to Cloudinary
    let avatarUrl = await uploadToCloudinary(localPath);
    
    // Fallback: Use local file path if Cloudinary not configured
    if (!avatarUrl) {
      const port = process.env.PORT || 5000;
      avatarUrl = `http://localhost:${port}/uploads/${req.file.filename}`;
    }

    // Save to user model
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    user.avatarUrl = avatarUrl;
    await user.save();
    
    res.json({
      success: true,
      message: 'Avatar uploaded successfully',
      avatarUrl,
      user
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Upload failed: ' + err.message });
  }
});

// Get profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Update profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, class: userClass, avatar } = req.body;
    const user = await User.findById(req.user._id);
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    if (name) user.name = name;
    if (userClass) user.class = userClass;
    if (avatar) user.avatar = avatar;
    
    await user.save();
    
    const userObj = user.toObject();
    delete userObj.password;
    
    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: userObj
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Get user stats and recent history
router.get('/stats', auth, async (req, res) => {
  try {
    const userId = req.user._id;
    
    // Find sessions user participated in
    const recentSessions = await Session.find({
      'students.studentId': userId,
      status: 'completed'
    })
    .populate('questionId')
    .sort({ completedAt: -1 })
    .limit(10);
    
    // Calculate accuracy
    const totalParticipation = await Session.countDocuments({
      'students.studentId': userId,
      status: 'completed'
    });
    
    // Find correct count
    const correctCount = await Session.countDocuments({
      'students': {
        $elemMatch: {
          studentId: userId,
          isCorrect: true
        }
      },
      status: 'completed'
    });
    
    // Ranks breakdown
    const ranks = { first: 0, second: 0, third: 0 };
    const completedSessions = await Session.find({
      'students.studentId': userId,
      status: 'completed'
    });
    
    completedSessions.forEach(session => {
      const studentData = session.students.find(s => s.studentId.toString() === userId.toString());
      if (studentData) {
        if (studentData.rank === 1) ranks.first++;
        else if (studentData.rank === 2) ranks.second++;
        else if (studentData.rank === 3) ranks.third++;
      }
    });

    res.json({
      success: true,
      stats: {
        points: req.user.points,
        totalSolved: req.user.totalSolved,
        totalParticipation,
        correctCount,
        accuracy: totalParticipation > 0 ? Math.round((correctCount / totalParticipation) * 100) : 0,
        ranks,
        weekly: req.user.weekly || { points: 0, solved: 0 },
        monthly: req.user.monthly || { points: 0, solved: 0 }
      },
      history: recentSessions.map(session => {
        const myData = session.students.find(s => s.studentId.toString() === userId.toString());
        return {
          sessionId: session._id,
          questionTitle: session.questionId?.title || 'Science Question',
          subject: session.questionId?.subject || 'General',
          timeTaken: myData?.timeTaken || 0,
          isCorrect: myData?.isCorrect || false,
          pointsAwarded: myData?.pointsAwarded || 0,
          rank: myData?.rank || null,
          completedAt: session.completedAt
        };
      })
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

export default router;
