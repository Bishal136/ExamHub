import express from 'express';
import Question from '../models/Question.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Get all questions
router.get('/', auth, async (req, res) => {
  try {
    const questions = await Question.find().select('-correctAnswer'); // hide correct answers to prevent frontend cheating!
    res.json({ success: true, questions });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Get questions by subject
router.get('/subject/:subject', auth, async (req, res) => {
  try {
    const { subject } = req.params;
    const questions = await Question.find({ subject }).select('-correctAnswer');
    res.json({ success: true, questions });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Create a new question
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, subject, chapter, difficulty, timeLimit, options, correctAnswer, tags } = req.body;
    
    if (!title || !description || !subject || !chapter || !options || options.length < 2 || !correctAnswer) {
      return res.status(400).json({ success: false, message: 'Please provide all required question fields' });
    }
    
    const newQuestion = new Question({
      title,
      description,
      subject,
      chapter,
      difficulty: difficulty || 'Medium',
      timeLimit: timeLimit || 60,
      options,
      correctAnswer,
      tags: tags || [],
      createdBy: req.user._id
    });
    
    await newQuestion.save();
    res.status(201).json({ success: true, question: newQuestion });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
});

// Seed sample questions if empty
export const seedQuestions = async () => {
  try {
    const count = await Question.countDocuments();
    if (count > 0) return;
    
    const sampleQuestions = [
      {
        title: "গতিবিদ্যা (Physics)",
        description: "একটি বস্তু স্থিরাবস্থা থেকে 2 m/s² সুষম ত্বরণে চলতে শুরু করলে, 5 সেকেন্ড পর এর বেগ কত হবে?",
        subject: "Physics",
        chapter: "গতিবিদ্যা",
        difficulty: "Easy",
        timeLimit: 45,
        options: ["5 m/s", "10 m/s", "15 m/s", "20 m/s"],
        correctAnswer: "10 m/s",
        tags: ["Newtonian Mechanics", "Equations of Motion"]
      },
      {
        title: "তড়িৎ রসায়ন (Chemistry)",
        description: "নিচের কোন ধাতুর জারণ বিভব সবচেয়ে বেশি?",
        subject: "Chemistry",
        chapter: "তড়িৎ রসায়ন",
        difficulty: "Medium",
        timeLimit: 30,
        options: ["Li (Lithium)", "Na (Sodium)", "K (Potassium)", "Cu (Copper)"],
        correctAnswer: "Li (Lithium)",
        tags: ["Electrochemistry", "Oxidation Potential"]
      },
      {
        title: "কোষ ও এর গঠন (Biology)",
        description: "কোষের শক্তিঘর বা Power House কাকে বলা হয়?",
        subject: "Biology",
        chapter: "কোষ ও এর গঠন",
        difficulty: "Easy",
        timeLimit: 30,
        options: ["গলজি বডি", "রাইবোজোম", "মাইটোকন্ড্রিয়া", "লাইসোজোম"],
        correctAnswer: "মাইটোকন্ড্রিয়া",
        tags: ["Cell Biology", "Mitochondria"]
      },
      {
        title: "সরলরেখা (Math)",
        description: "y = 2x + 3 সরলরেখার ঢাল (slope) কত?",
        subject: "Math",
        chapter: "সরলরেখা",
        difficulty: "Easy",
        timeLimit: 45,
        options: ["1", "2", "3", "-2"],
        correctAnswer: "2",
        tags: ["Coordinate Geometry", "Straight Line"]
      },
      {
        title: "HTML ট্যাগ (ICT)",
        description: "HTML-এ হাইপারলিঙ্ক তৈরি করার জন্য নিচের কোন ট্যাগটি ব্যবহৃত হয়?",
        subject: "ICT",
        chapter: "HTML ও ওয়েব ডিজাইন",
        difficulty: "Easy",
        timeLimit: 30,
        options: ["<link>", "<a>", "<href>", "<src>"],
        correctAnswer: "<a>",
        tags: ["Web Design", "HTML"]
      },
      {
        title: "মহাকর্ষ ও অভিকর্ষ (Physics)",
        description: "ভূপৃষ্ঠ থেকে পৃথিবীর ব্যাসার্ধের সমান উচ্চতায় অভিকর্ষজ ত্বরণ 'g' এর মান কত হবে?",
        subject: "Physics",
        chapter: "মহাকর্ষ ও অভিকর্ষ",
        difficulty: "Hard",
        timeLimit: 60,
        options: ["g/2", "g/4", "g/9", "g/16"],
        correctAnswer: "g/4",
        tags: ["Gravity", "g-variation"]
      },
      {
        title: "জৈব রসায়ন (Chemistry)",
        description: "নিচের কোনটি একটি অ্যারোমেটিক যৌগ?",
        subject: "Chemistry",
        chapter: "জৈব রসায়ন",
        difficulty: "Medium",
        timeLimit: 45,
        options: ["মিথেন", "বেনজিন", "ইথেন", "প্রোপেন"],
        correctAnswer: "বেনজিন",
        tags: ["Organic Chemistry", "Aromatic compounds"]
      },
      {
        title: "উদ্ভিদ শারীরতত্ত্ব (Biology)",
        description: "সালোকসংশ্লেষণে আলোক নিরপেক্ষ পর্যায়ের কার্বন ডাই-অক্সাইড বিজারণের C3 চক্রের প্রথম স্থায়ী পদার্থ কোনটি?",
        subject: "Biology",
        chapter: "উদ্ভিদ শারীরতত্ত্ব",
        difficulty: "Hard",
        timeLimit: 60,
        options: ["অক্সালোঅ্যাসিটিক অ্যাসিড", "৩-ফসফোগ্লিসারিক অ্যাসিড", "মেলিক অ্যাসিড", "পাইরুভিক অ্যাসিড"],
        correctAnswer: "৩-ফসফোগ্লিসারিক অ্যাসিড",
        tags: ["Plant Physiology", "Calvin Cycle"]
      },
      {
        title: "ক্যালকুলাস (Math)",
        description: "d/dx (sin(x²)) এর মান কত?",
        subject: "Math",
        chapter: "ক্যালকুলাস",
        difficulty: "Medium",
        timeLimit: 60,
        options: ["cos(x²)", "2x * cos(x²)", "2 * cos(x²)", "-2x * cos(x²)"],
        correctAnswer: "2x * cos(x²)",
        tags: ["Calculus", "Differentiation"]
      },
      {
        title: "সংখ্যা পদ্ধতি (ICT)",
        description: "ডেসিমাল সংখ্যা 13-এর বাইনারি মান কত?",
        subject: "ICT",
        chapter: "সংখ্যা পদ্ধতি",
        difficulty: "Medium",
        timeLimit: 40,
        options: ["1101", "1011", "1110", "1001"],
        correctAnswer: "1101",
        tags: ["Number System", "Binary Converter"]
      }
    ];
    
    await Question.insertMany(sampleQuestions);
    console.log('Successfully seeded science questions database!');
  } catch (err) {
    console.error('Error seeding questions:', err);
  }
};

export default router;
