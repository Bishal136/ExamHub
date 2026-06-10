import express from 'express';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Get weekly leaderboard
router.get('/weekly', auth, async (req, res) => {
  try {
    const leaderboard = await User.find()
      .select('name avatar class group weekly totalSolved points')
      .sort({ 'weekly.points': -1, 'weekly.solved': -1 })
      .limit(20);
      
    res.json({
      success: true,
      leaderboard: leaderboard.map((user, idx) => ({
        rank: idx + 1,
        userId: user._id,
        name: user.name,
        avatar: user.avatar,
        class: user.class,
        group: user.group,
        points: user.weekly.points,
        solved: user.weekly.solved
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Get monthly leaderboard
router.get('/monthly', auth, async (req, res) => {
  try {
    const leaderboard = await User.find()
      .select('name avatar class group monthly totalSolved points')
      .sort({ 'monthly.points': -1, 'monthly.solved': -1 })
      .limit(20);
      
    res.json({
      success: true,
      leaderboard: leaderboard.map((user, idx) => ({
        rank: idx + 1,
        userId: user._id,
        name: user.name,
        avatar: user.avatar,
        class: user.class,
        group: user.group,
        points: user.monthly.points,
        solved: user.monthly.solved
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Get all-time leaderboard
router.get('/alltime', auth, async (req, res) => {
  try {
    const leaderboard = await User.find()
      .select('name avatar class group points totalSolved')
      .sort({ points: -1, totalSolved: -1 })
      .limit(20);
      
    res.json({
      success: true,
      leaderboard: leaderboard.map((user, idx) => ({
        rank: idx + 1,
        userId: user._id,
        name: user.name,
        avatar: user.avatar,
        class: user.class,
        group: user.group,
        points: user.points,
        solved: user.totalSolved
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

export default router;
