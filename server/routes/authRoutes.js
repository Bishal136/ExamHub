import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Register a new user
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, class: userClass } = req.body;
    
    // Validate inputs
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please enter all required fields' });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }
    
    // Select avatar randomly (avatar1 to avatar8)
    const avatarNum = Math.floor(Math.random() * 8) + 1;
    const avatar = `avatar${avatarNum}`;
    
    // Create new user
    const newUser = new User({
      name,
      email,
      password,
      class: userClass || '11th',
      group: 'Science',
      avatar
    });
    
    await newUser.save();
    
    // Generate JWT
    const token = jwt.sign(
      { userId: newUser._id },
      process.env.JWT_SECRET || 'super_secret_examhub_token_key_123',
      { expiresIn: '7d' }
    );
    
    // Send response (exclude password)
    const userObj = newUser.toObject();
    delete userObj.password;
    
    res.status(201).json({
      success: true,
      token,
      user: userObj
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please enter email and password' });
    }
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }
    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }
    
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'super_secret_examhub_token_key_123',
      { expiresIn: '7d' }
    );
    
    const userObj = user.toObject();
    delete userObj.password;
    
    res.json({
      success: true,
      token,
      user: userObj
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Get current user profile (alternative placement, but useful to have)
router.get('/me', auth, async (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

export default router;
