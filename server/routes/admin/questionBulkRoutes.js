import express from 'express';
import multer from 'multer';
import Question from '../../models/Question.js';
import { auth } from '../../middleware/auth.js';
import { adminAuth, roleAuth } from '../../middleware/adminAuth.js';

const router = express.Router();

// Use memory storage for quick validation without writing to disk
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 } // 2MB limit
});

// Helper: Calculate text similarity (Levenshtein distance base)
const calculateSimilarity = (str1, str2) => {
  if (!str1 || !str2) return 0;
  const s1 = str1.trim().toLowerCase();
  const s2 = str2.trim().toLowerCase();
  
  if (s1 === s2) return 100;
  
  const track = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(null));
  for (let i = 0; i <= s1.length; i += 1) track[0][i] = i;
  for (let j = 0; j <= s2.length; j += 1) track[j][0] = j;
  
  for (let j = 1; j <= s2.length; j += 1) {
    for (let i = 1; i <= s1.length; i += 1) {
      const indicator = s1[i - 1] === s2[j - 1] ? 0 : 1;
      track[j][i] = Math.min(
        track[j][i - 1] + 1, // deletion
        track[j - 1][i] + 1, // insertion
        track[j - 1][i - 1] + indicator // substitution
      );
    }
  }
  
  const distance = track[s2.length][s1.length];
  const maxLen = Math.max(s1.length, s2.length);
  return Math.round(((maxLen - distance) / maxLen) * 100);
};

// ══════════════════════════════════════════════════════════════════════════════
// 1. POST /api/admin/questions/bulk-upload
//    Parse and validate uploaded JSON or CSV file
// ══════════════════════════════════════════════════════════════════════════════
router.post('/bulk-upload', auth, adminAuth, roleAuth(['super_admin', 'content_admin']), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'কোনো ফাইল আপলোড করা হয়নি।' });
    }

    const fileName = req.file.originalname;
    const fileContent = req.file.buffer.toString('utf-8');
    let questions = [];

    if (fileName.endsWith('.json')) {
      try {
        const parsed = JSON.parse(fileContent);
        questions = parsed.questions || parsed;
      } catch (err) {
        return res.status(400).json({ success: false, message: 'JSON ফাইলের ফরম্যাট সঠিক নয়।' });
      }
    } else if (fileName.endsWith('.csv')) {
      // Parse CSV line by line
      const lines = fileContent.split(/\r?\n/);
      if (lines.length <= 1) {
        return res.status(400).json({ success: false, message: 'CSV ফাইলে পর্যাপ্ত তথ্য নেই।' });
      }

      // Read Header Row
      // Expected header columns: Subject | Chapter | Class | Difficulty | Question(Bangla) | OptionA | OptionB | OptionC | OptionD | CorrectAnswer | Explanation | TimeLimit
      const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Custom CSV Split (handling values with commas wrapped in quotes)
        const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',');
        const row = matches.map(val => val.trim().replace(/^"|"$/g, ''));

        if (row.length < 10) continue;

        // Columns Map
        questions.push({
          subject: row[0],
          chapter: row[1],
          class: row[2] || '11th',
          difficulty: row[3] || 'medium',
          questionBangla: row[4],
          options: [
            { key: 'A', text: row[5], textBangla: row[5] },
            { key: 'B', text: row[6], textBangla: row[6] },
            { key: 'C', text: row[7], textBangla: row[7] },
            { key: 'D', text: row[8], textBangla: row[8] }
          ],
          correctAnswer: row[9], // A, B, C, or D
          explanationBangla: row[10] || '',
          timeLimit: parseInt(row[11]) || 60
        });
      }
    } else {
      return res.status(400).json({ success: false, message: 'শুধুমাত্র .json বা .csv ফাইল সমর্থিত।' });
    }

    if (!Array.isArray(questions)) {
      return res.status(400).json({ success: false, message: 'প্রশ্ন তালিকা ফরম্যাট ভুল।' });
    }

    const VALID_SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'Math', 'ICT'];
    const VALID_DIFFICULTIES = ['easy', 'medium', 'hard', 'Easy', 'Medium', 'Hard'];
    const VALID_CLASSES = ['11th', '12th'];

    const errors = [];
    const validQuestions = [];
    const existingQuestions = await Question.find({ status: { $ne: 'deleted' } }).select('description _id');

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const rowNum = i + 1;
      const rowErrors = [];

      // Extract details
      const subject = q.subject || '';
      const chapter = q.chapter || '';
      const difficulty = q.difficulty || 'medium';
      const userClass = q.class || '11th';
      const questionBangla = q.questionBangla || (q.question && q.question.bangla);
      const options = q.options;
      const correctAnswer = q.correctAnswer;

      if (!subject) rowErrors.push('বিষয় (subject) নেই।');
      else if (!VALID_SUBJECTS.includes(subject.charAt(0).toUpperCase() + subject.slice(1).toLowerCase().replace('ict', 'ICT'))) {
        rowErrors.push(`অবৈধ বিষয়: ${subject}`);
      }

      if (!chapter) rowErrors.push('অধ্যায় (chapter) নেই।');
      if (!questionBangla) rowErrors.push('প্রশ্ন বিবরণ (questionBangla) নেই।');
      else if (questionBangla.length < 10) rowErrors.push('প্রশ্ন বিবরণ ১০ অক্ষরের চেয়ে ছোট।');

      if (!VALID_CLASSES.includes(userClass)) rowErrors.push(`অবৈধ শ্রেণী: ${userClass}`);
      if (!VALID_DIFFICULTIES.includes(difficulty.toLowerCase())) rowErrors.push(`অবৈধ স্তর: ${difficulty}`);

      if (!Array.isArray(options) || options.length !== 4) {
        rowErrors.push('অপশন সংখ্যা ৪টি হতে হবে।');
      } else {
        options.forEach((opt, idx) => {
          const text = typeof opt === 'string' ? opt : (opt.textBangla || opt.text);
          if (!text) rowErrors.push(`অপশন ${idx + 1} খালি।`);
        });
      }

      if (!correctAnswer) {
        rowErrors.push('সঠিক উত্তর (correctAnswer) নেই।');
      }

      // Duplicate Check (90% similarity)
      let duplicateWarning = null;
      if (questionBangla) {
        for (const existing of existingQuestions) {
          const similarity = calculateSimilarity(questionBangla, existing.description);
          if (similarity >= 90) {
            duplicateWarning = `ডাটাবেজের প্রশ্ন (ID: ${existing._id}) এর সাথে ${similarity}% মিল রয়েছে।`;
            break;
          }
        }
      }

      if (rowErrors.length > 0) {
        errors.push({ index: rowNum, error: rowErrors.join(' | ') });
      } else {
        // Resolve Option values
        let mappedOptions = [];
        let resolvedCorrectAnswer = '';

        if (options.every(o => typeof o === 'string')) {
          mappedOptions = options;
          resolvedCorrectAnswer = correctAnswer;
        } else {
          mappedOptions = options.map(o => o.textBangla || o.text);
          // If correctAnswer is a key (A, B, C, D)
          const correctOpt = options.find(o => o.key === correctAnswer);
          if (correctOpt) {
            resolvedCorrectAnswer = correctOpt.textBangla || correctOpt.text;
          } else {
            resolvedCorrectAnswer = correctAnswer;
          }
        }

        const formattedQ = {
          subject: subject.charAt(0).toUpperCase() + subject.slice(1).toLowerCase().replace('ict', 'ICT'),
          chapter: chapter.trim(),
          topic: q.topic || 'General',
          class: userClass,
          difficulty: difficulty.charAt(0).toUpperCase() + difficulty.slice(1).toLowerCase(),
          title: questionBangla.length > 50 ? questionBangla.substring(0, 47) + '...' : questionBangla,
          description: questionBangla,
          options: mappedOptions,
          correctAnswer: resolvedCorrectAnswer,
          explanation: q.explanationBangla || (q.explanation && q.explanation.bangla) || '',
          timeLimit: parseInt(q.timeLimit) || 60,
          points: parseInt(q.points) || 10,
          tags: q.tags || [],
          source: q.source || '',
          duplicateWarning
        };

        validQuestions.push(formattedQ);
      }
    }

    res.json({
      success: true,
      totalQuestions: questions.length,
      validQuestions: validQuestions.length,
      invalidQuestions: errors.length,
      errors,
      preview: validQuestions
    });

  } catch (err) {
    res.status(500).json({ success: false, message: 'ফাইল পার্সিং ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 2. POST /api/admin/questions/bulk-save
//    Save only validated questions to the database
// ══════════════════════════════════════════════════════════════════════════════
router.post('/bulk-save', auth, adminAuth, roleAuth(['super_admin', 'content_admin']), async (req, res) => {
  try {
    const { questions, status } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, message: 'সংরক্ষণের জন্য কোনো প্রশ্ন পাওয়া যায়নি।' });
    }

    const targetStatus = ['draft', 'published'].includes(status) ? status : 'draft';
    const finalQuestions = questions.map(q => ({
      ...q,
      status: targetStatus,
      createdBy: req.user._id,
      createdAt: new Date(),
      updatedAt: new Date()
    }));

    const result = await Question.insertMany(finalQuestions);
    res.json({
      success: true,
      message: `${result.length} টি প্রশ্ন সফলভাবে সংরক্ষণ করা হয়েছে।`,
      count: result.length
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'সংরক্ষণ ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 3. GET /api/admin/questions/template
//    Expose JSON bulk import template
// ══════════════════════════════════════════════════════════════════════════════
router.get('/template', (req, res) => {
  const template = {
    questions: [
      {
        subject: "Physics",
        chapter: "गति (Motion)",
        topic: "সরলরেখায় গতি",
        class: "11th",
        difficulty: "medium",
        questionBangla: "একটি বস্তু 5 m/s বেগে গতিশীল। 2 সেকেন্ড পর এর বেগ কত হবে যদি ত্বরণ 2 m/s² হয়?",
        options: [
          { "key": "A", "text": "7 m/s", "textBangla": "৭ মি/সে" },
          { "key": "B", "text": "9 m/s", "textBangla": "৯ মি/সে" },
          { "key": "C", "text": "10 m/s", "textBangla": "১০ মি/সে" },
          { "key": "D", "text": "14 m/s", "textBangla": "১৪ মি/সে" }
        ],
        correctAnswer: "B",
        explanationBangla: "v = u + at = 5 + 2×2 = 9 m/s",
        timeLimit: 60,
        points: 10,
        tags: ["velocity", "acceleration"],
        source: "HSC Physics Book"
      }
    ]
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=question_import_template.json');
  res.send(JSON.stringify(template, null, 2));
});

export default router;
