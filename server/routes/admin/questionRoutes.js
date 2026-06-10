/**
 * server/routes/admin/questionRoutes.js
 * ──────────────────────────────────────
 * Full CRUD + moderation + bulk-upload API for the admin question bank.
 *
 * Mount point: /api/admin/questions   (registered in server.js)
 * Auth chain:  auth  →  roleAuth guard per route
 *
 * Status flow:
 *   draft ──► review ──► published ──► archived
 *                                  └──► deleted  (soft-delete, never removes DB doc)
 */

import express from 'express';
import { auth } from '../../middleware/auth.js';
import {
  requireContentAdmin,
  requireModerator,
  requireSuperAdmin,
  requireAnyAdmin,
} from '../../middleware/roleAuth.js';
import Question from '../../models/Question.js';
import multer from 'multer';
import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Memory storage for quick file uploads
const storage = multer.memoryStorage();
const fileUpload = multer({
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
        track[j][i - 1] + 1,
        track[j - 1][i] + 1,
        track[j - 1][i - 1] + indicator
      );
    }
  }
  
  const distance = track[s2.length][s1.length];
  const maxLen = Math.max(s1.length, s2.length);
  return Math.round(((maxLen - distance) / maxLen) * 100);
};

// ─── Allowed status transitions ────────────────────────────────────────────────
const STATUS_FLOW = {
  draft:     ['review', 'deleted'],
  review:    ['draft', 'published', 'deleted'],
  published: ['archived', 'deleted'],
  archived:  ['published', 'deleted'],
  deleted:   [], // terminal — only super_admin can restore via PUT
};

// ─── Validation helper ─────────────────────────────────────────────────────────
const REQUIRED_FIELDS = ['title', 'description', 'subject', 'chapter', 'options', 'correctAnswer'];
const VALID_SUBJECTS   = ['Physics', 'Chemistry', 'Biology', 'Math', 'ICT'];
const VALID_DIFFICULTY = ['Easy', 'Medium', 'Hard'];

/**
 * Validate a single question payload.
 * Returns an array of Bengali error strings (empty = valid).
 */
const validateQuestion = (body) => {
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (!body[field] || (Array.isArray(body[field]) && body[field].length === 0)) {
      const labels = {
        title:         'শিরোনাম (title)',
        description:   'প্রশ্নের বিবরণ (description)',
        subject:       'বিষয় (subject)',
        chapter:       'অধ্যায় (chapter)',
        options:       'অপশন তালিকা (options)',
        correctAnswer: 'সঠিক উত্তর (correctAnswer)',
      };
      errors.push(`${labels[field]} প্রয়োজনীয় কিন্তু পাওয়া যায়নি।`);
    }
  }

  if (body.subject && !VALID_SUBJECTS.includes(body.subject)) {
    errors.push(`বিষয় অবশ্যই এর মধ্যে একটি হতে হবে: ${VALID_SUBJECTS.join(', ')}`);
  }

  if (body.difficulty && !VALID_DIFFICULTY.includes(body.difficulty)) {
    errors.push(`কাঠিন্যস্তর অবশ্যই Easy, Medium অথবা Hard হতে হবে।`);
  }

  if (Array.isArray(body.options) && body.options.length < 2) {
    errors.push('কমপক্ষে ২টি অপশন থাকতে হবে।');
  }

  if (body.options && body.correctAnswer && !body.options.includes(body.correctAnswer)) {
    errors.push('সঠিক উত্তরটি অবশ্যই অপশন তালিকার মধ্যে থাকতে হবে।');
  }

  if (body.timeLimit !== undefined) {
    const tl = Number(body.timeLimit);
    if (isNaN(tl) || tl < 10 || tl > 300) {
      errors.push('সময়সীমা ১০ থেকে ৩০০ সেকেন্ডের মধ্যে হতে হবে।');
    }
  }

  return errors;
};

// ══════════════════════════════════════════════════════════════════════════════
// 1.  GET /api/admin/questions
//     List all questions with filters, pagination, and sorting.
//     Access: any admin role
// ══════════════════════════════════════════════════════════════════════════════
router.get('/', auth, requireAnyAdmin, async (req, res) => {
  try {
    const {
      subject,
      chapter,
      difficulty,
      status,
      search,
      page    = 1,
      limit   = 20,
      sortBy  = 'createdAt',   // createdAt | usageCount | updatedAt
      order   = 'desc',
    } = req.query;

    // ── Build filter ──────────────────────────────────────────────────────────
    const filter = {};

    if (subject)    filter.subject    = subject;
    if (chapter)    filter.chapter    = { $regex: chapter, $options: 'i' };
    if (difficulty) filter.difficulty = difficulty;

    // Status filter: default to everything except soft-deleted for non-super-admins
    if (status) {
      filter.status = status;
    } else if (req.user.role !== 'super_admin') {
      filter.status = { $ne: 'deleted' };
    }

    if (search) {
      filter.$or = [
        { title:       { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags:        { $regex: search, $options: 'i' } },
      ];
    }

    // ── Pagination ────────────────────────────────────────────────────────────
    const pageNum  = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip     = (pageNum - 1) * limitNum;

    // ── Sort ──────────────────────────────────────────────────────────────────
    const allowedSorts = ['createdAt', 'updatedAt', 'usageCount', 'title'];
    const sortField    = allowedSorts.includes(sortBy) ? sortBy : 'createdAt';
    const sortDir      = order === 'asc' ? 1 : -1;

    // ── Query ─────────────────────────────────────────────────────────────────
    const [questions, total] = await Promise.all([
      Question.find(filter)
        .sort({ [sortField]: sortDir })
        .skip(skip)
        .limit(limitNum)
        .populate('createdBy',    'name email role')
        .populate('lastEditedBy', 'name email role'),
      Question.countDocuments(filter),
    ]);

    res.json({
      success: true,
      total,
      page:       pageNum,
      limit:      limitNum,
      totalPages: Math.ceil(total / limitNum),
      questions,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'প্রশ্ন তালিকা লোড করতে ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 2.  POST /api/admin/questions
//     Add a new question.  Auto-status = draft.
//     Access: content_admin, super_admin
// ══════════════════════════════════════════════════════════════════════════════
router.post('/', auth, requireContentAdmin, async (req, res) => {
  try {
    const errors = validateQuestion(req.body);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'যাচাইকরণ ব্যর্থ হয়েছে। নিচের ত্রুটিগুলো ঠিক করুন।',
        errors,
      });
    }

    const {
      title, description, subject, chapter, topic,
      difficulty, timeLimit, options, correctAnswer,
      explanation, tags,
    } = req.body;

    const question = new Question({
      title:         title.trim(),
      description:   description.trim(),
      subject,
      chapter:       chapter.trim(),
      topic:         (topic || 'General').trim(),
      difficulty:    difficulty || 'Medium',
      timeLimit:     timeLimit  || 60,
      options:       options.map(o => o.trim()),
      correctAnswer: correctAnswer.trim(),
      explanation:   (explanation || '').trim(),
      tags:          Array.isArray(tags) ? tags : [],
      status:        'draft',           // always starts as draft
      createdBy:     req.user._id,
      lastEditedBy:  req.user._id,
    });

    await question.save();

    res.status(201).json({
      success: true,
      message: 'প্রশ্নটি সফলভাবে ড্রাফট হিসেবে তৈরি করা হয়েছে।',
      question,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'প্রশ্ন তৈরি করতে ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 3.  PUT /api/admin/questions/:id
//     Update allowed fields + track who made the change.
//     Access: content_admin, super_admin
// ══════════════════════════════════════════════════════════════════════════════
router.put('/:id', auth, requireContentAdmin, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question || question.status === 'deleted') {
      return res.status(404).json({ success: false, message: 'প্রশ্নটি পাওয়া যায়নি।' });
    }

    // Only these fields may be changed via PUT
    const EDITABLE = [
      'title', 'description', 'subject', 'chapter', 'topic',
      'difficulty', 'timeLimit', 'options', 'correctAnswer',
      'explanation', 'tags',
    ];

    // Partial-update: only apply keys present in the request body
    const updates = {};
    for (const key of EDITABLE) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'পরিবর্তনযোগ্য কোনো ফিল্ড পাঠানো হয়নি।',
        allowed: EDITABLE,
      });
    }

    // Run validation on merged data (so partial updates still stay consistent)
    const merged = { ...question.toObject(), ...updates };
    const errors = validateQuestion(merged);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'যাচাইকরণ ব্যর্থ হয়েছে।',
        errors,
      });
    }

    // Apply changes
    Object.assign(question, updates);
    question.lastEditedBy = req.user._id;
    // updatedAt is handled by the pre-save hook

    await question.save();
    await question.populate('createdBy lastEditedBy', 'name email role');

    res.json({
      success: true,
      message: 'প্রশ্নটি সফলভাবে আপডেট করা হয়েছে।',
      updatedFields: Object.keys(updates),
      question,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'প্রশ্ন আপডেট করতে ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 4.  DELETE /api/admin/questions/:id
//     SOFT delete — sets status = 'deleted', never removes the DB document.
//     Access: super_admin only
// ══════════════════════════════════════════════════════════════════════════════
router.delete('/:id', auth, requireSuperAdmin, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'প্রশ্নটি পাওয়া যায়নি।' });
    }

    if (question.status === 'deleted') {
      return res.status(409).json({
        success: false,
        message: 'প্রশ্নটি ইতিমধ্যেই মুছে ফেলা হয়েছে।',
      });
    }

    question.status       = 'deleted';
    question.lastEditedBy = req.user._id;
    await question.save();

    res.json({
      success: true,
      message: 'প্রশ্নটি সফলভাবে মুছে ফেলা হয়েছে (সফট ডিলিট)। ডেটা সংরক্ষিত আছে।',
      questionId: question._id,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'প্রশ্ন মুছতে ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 5.  PATCH /api/admin/questions/:id/status
//     Status transition with flow validation.
//     Access: moderator+ (publish/archive), super_admin (restore deleted)
// ══════════════════════════════════════════════════════════════════════════════
router.patch('/:id/status', auth, requireModerator, async (req, res) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'নতুন স্ট্যাটাস প্রদান করা হয়নি।',
        validStatuses: Object.keys(STATUS_FLOW),
      });
    }

    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'প্রশ্নটি পাওয়া যায়নি।' });
    }

    const currentStatus = question.status;
    const allowed       = STATUS_FLOW[currentStatus] || [];

    // Super admin can bypass the flow to restore deleted questions
    const isSuperAdmin = req.user.role === 'super_admin';
    if (!allowed.includes(status) && !(isSuperAdmin && currentStatus === 'deleted')) {
      return res.status(422).json({
        success:       false,
        message:       `"${currentStatus}" থেকে "${status}" স্ট্যাটাসে পরিবর্তন করা সম্ভব নয়।`,
        currentStatus,
        allowedNext:   allowed,
      });
    }

    question.status       = status;
    question.lastEditedBy = req.user._id;
    await question.save();

    res.json({
      success: true,
      message: `প্রশ্নের স্ট্যাটাস "${currentStatus}" থেকে "${status}"-এ পরিবর্তন হয়েছে।`,
      previousStatus: currentStatus,
      currentStatus:  status,
      question,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'স্ট্যাটাস পরিবর্তন করতে ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 6.  POST /api/admin/questions/bulk
//     Bulk-upload an array of questions (JSON body).
//     Each question is validated independently; failures are collected and
//     returned alongside successful inserts.
//     Access: content_admin, super_admin
// ══════════════════════════════════════════════════════════════════════════════
router.post('/bulk', auth, requireContentAdmin, async (req, res) => {
  try {
    const { questions } = req.body;

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'একটি প্রশ্নের JSON অ্যারে পাঠান: { "questions": [...] }',
      });
    }

    if (questions.length > 200) {
      return res.status(400).json({
        success: false,
        message: 'একসাথে সর্বোচ্চ ২০০টি প্রশ্ন আপলোড করা যাবে।',
      });
    }

    const succeeded = [];
    const failed    = [];

    for (let i = 0; i < questions.length; i++) {
      const raw    = questions[i];
      const errors = validateQuestion(raw);

      if (errors.length > 0) {
        failed.push({ index: i, input: raw, errors });
        continue;
      }

      try {
        const q = new Question({
          title:         raw.title.trim(),
          description:   raw.description.trim(),
          subject:       raw.subject,
          chapter:       raw.chapter.trim(),
          topic:         (raw.topic || 'General').trim(),
          difficulty:    raw.difficulty || 'Medium',
          timeLimit:     raw.timeLimit  || 60,
          options:       raw.options.map(o => o.trim()),
          correctAnswer: raw.correctAnswer.trim(),
          explanation:   (raw.explanation || '').trim(),
          tags:          Array.isArray(raw.tags) ? raw.tags : [],
          status:        'draft',
          createdBy:     req.user._id,
          lastEditedBy:  req.user._id,
        });
        await q.save();
        succeeded.push({ index: i, id: q._id, title: q.title });
      } catch (saveErr) {
        failed.push({ index: i, input: raw, errors: [saveErr.message] });
      }
    }

    const allOk = failed.length === 0;
    res.status(allOk ? 201 : 207).json({
      success:        allOk,
      message:        `${succeeded.length}টি প্রশ্ন সফলভাবে যুক্ত হয়েছে, ${failed.length}টি ব্যর্থ হয়েছে।`,
      totalReceived:  questions.length,
      successCount:   succeeded.length,
      failureCount:   failed.length,
      succeeded,
      failed,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'বাল্ক আপলোড ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 7.  POST /api/admin/questions/bulk-upload
//     Accept file upload (JSON/CSV), validate, check similarity, return preview
// ══════════════════════════════════════════════════════════════════════════════
router.post('/bulk-upload', auth, requireContentAdmin, fileUpload.single('file'), async (req, res) => {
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
      const lines = fileContent.split(/\r?\n/);
      if (lines.length <= 1) {
        return res.status(400).json({ success: false, message: 'CSV ফাইলে পর্যাপ্ত তথ্য নেই।' });
      }

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',');
        const row = matches.map(val => val.trim().replace(/^"|"$/g, ''));

        if (row.length < 10) continue;

        questions.push({
          subject: row[0],
          chapter: row[1],
          class: row[2] || '11th',
          difficulty: row[3] || 'Medium',
          questionBangla: row[4],
          options: [
            { key: 'A', text: row[5], textBangla: row[5] },
            { key: 'B', text: row[6], textBangla: row[6] },
            { key: 'C', text: row[7], textBangla: row[7] },
            { key: 'D', text: row[8], textBangla: row[8] }
          ],
          correctAnswer: row[9],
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

    const errors = [];
    const validQuestions = [];
    const existingQuestions = await Question.find({ status: { $ne: 'deleted' } }).select('description _id');

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const rowNum = i + 1;
      const rowErrors = [];

      const subject = q.subject || '';
      const chapter = q.chapter || '';
      const difficulty = q.difficulty || 'Medium';
      const userClass = q.class || '11th';
      const questionBangla = q.questionBangla || (q.question && q.question.bangla);
      const options = q.options;
      const correctAnswer = q.correctAnswer;

      if (!subject) rowErrors.push('বিষয় নেই।');
      else if (!VALID_SUBJECTS.includes(subject.charAt(0).toUpperCase() + subject.slice(1).toLowerCase().replace('ict', 'ICT'))) {
        rowErrors.push(`অবৈধ বিষয়: ${subject}`);
      }

      if (!chapter) rowErrors.push('অধ্যায় নেই।');
      if (!questionBangla) rowErrors.push('প্রশ্ন বিবরণ নেই।');
      else if (questionBangla.length < 10) rowErrors.push('প্রশ্ন বিবরণ ১০ অক্ষরের চেয়ে ছোট।');

      if (!VALID_DIFFICULTY.includes(difficulty.charAt(0).toUpperCase() + difficulty.slice(1).toLowerCase())) {
        rowErrors.push(`অবৈধ স্তর: ${difficulty}`);
      }

      if (!Array.isArray(options) || options.length !== 4) {
        rowErrors.push('অপশন সংখ্যা ৪টি হতে হবে।');
      } else {
        options.forEach((opt, idx) => {
          const text = typeof opt === 'string' ? opt : (opt.textBangla || opt.text);
          if (!text) rowErrors.push(`অপশন ${idx + 1} খালি।`);
        });
      }

      if (!correctAnswer) {
        rowErrors.push('সঠিক উত্তর নেই।');
      }

      // Check duplicate similarity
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
        let mappedOptions = [];
        let resolvedCorrectAnswer = '';

        if (options.every(o => typeof o === 'string')) {
          mappedOptions = options;
          resolvedCorrectAnswer = correctAnswer;
        } else {
          mappedOptions = options.map(o => o.textBangla || o.text);
          const correctOpt = options.find(o => o.key === correctAnswer);
          if (correctOpt) {
            resolvedCorrectAnswer = correctOpt.textBangla || correctOpt.text;
          } else {
            resolvedCorrectAnswer = correctAnswer;
          }
        }

        validQuestions.push({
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
        });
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
// 8.  POST /api/admin/questions/bulk-save
//     Save verified list of questions
// ══════════════════════════════════════════════════════════════════════════════
router.post('/bulk-save', auth, requireContentAdmin, async (req, res) => {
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
      lastEditedBy: req.user._id,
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
// 9.  GET /api/admin/questions/template
//     Expose JSON bulk template
// ══════════════════════════════════════════════════════════════════════════════
router.get('/template', (req, res) => {
  const template = {
    questions: [
      {
        subject: "Physics",
        chapter: "গতিবিদ্যা",
        topic: "সরলরেখায় গতি",
        class: "11th",
        difficulty: "Medium",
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

// ══════════════════════════════════════════════════════════════════════════════
// 10. POST /api/admin/questions/parse-excel
//     Read uploaded Excel file, validate rows, and return json response
// ══════════════════════════════════════════════════════════════════════════════
router.post('/parse-excel', auth, requireContentAdmin, fileUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'কোনো ফাইল আপলোড করা হয়নি।' });
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);

    const questions = [];
    const errors = [];
    const existingQuestions = await Question.find({ status: { $ne: 'deleted' } }).select('description _id');
    
    // Helper to extract clean string value from cell
    const getCellStr = (row, colNum) => {
      const cell = row.getCell(colNum);
      if (!cell || cell.value === null || cell.value === undefined) return '';
      if (typeof cell.value === 'object') {
        return cell.value.result !== undefined ? String(cell.value.result) : (cell.value.text || '');
      }
      return String(cell.value);
    };

    workbook.eachSheet((worksheet) => {
      if (worksheet.name === 'Instructions') return;

      worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        if (rowNumber === 1) return; // skip header row

        const subject = getCellStr(row, 1);
        const chapter = getCellStr(row, 2);
        const topic = getCellStr(row, 3) || 'General';
        const userClass = getCellStr(row, 4) || '11th';
        const difficulty = getCellStr(row, 5) || 'Medium';
        const questionBangla = getCellStr(row, 6);
        const questionEnglish = getCellStr(row, 7);
        const optA = getCellStr(row, 8);
        const optB = getCellStr(row, 9);
        const optC = getCellStr(row, 10);
        const optD = getCellStr(row, 11);
        const correctAnswerKey = getCellStr(row, 12).toUpperCase().trim();
        const explanationBangla = getCellStr(row, 13);
        const timeLimit = parseInt(getCellStr(row, 14)) || 60;
        const points = parseInt(getCellStr(row, 15)) || 10;
        const source = getCellStr(row, 16);

        // Skip completely empty row
        if (!subject && !chapter && !questionBangla) return;

        const rowErrors = [];

        if (!subject) rowErrors.push('বিষয় (Subject) নেই।');
        else if (!VALID_SUBJECTS.includes(subject.charAt(0).toUpperCase() + subject.slice(1).toLowerCase().replace('ict', 'ICT'))) {
          rowErrors.push(`অবৈধ বিষয়: ${subject}`);
        }

        if (!chapter) rowErrors.push('অধ্যায় (Chapter) নেই।');
        if (!questionBangla) rowErrors.push('প্রশ্ন বিবরণ নেই।');
        else if (questionBangla.length < 10) rowErrors.push('প্রশ্ন বিবরণ ১০ অক্ষরের চেয়ে ছোট।');

        if (!['11th', '12th'].includes(userClass)) {
          rowErrors.push(`অবৈধ শ্রেণী: ${userClass}`);
        }

        if (!VALID_DIFFICULTY.includes(difficulty.charAt(0).toUpperCase() + difficulty.slice(1).toLowerCase())) {
          rowErrors.push(`অবৈধ স্তর: ${difficulty}`);
        }

        if (!optA || !optB || !optC || !optD) {
          rowErrors.push('চারটি অপশনই (Option A, B, C, D) পূরণ করতে হবে।');
        }

        if (!correctAnswerKey || !['A', 'B', 'C', 'D'].includes(correctAnswerKey)) {
          rowErrors.push('সঠিক উত্তর অবশ্যই A, B, C, অথবা D হতে হবে।');
        }

        // Check duplicate similarity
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

        const options = [optA, optB, optC, optD];
        const optIndex = ['A', 'B', 'C', 'D'].indexOf(correctAnswerKey);
        const resolvedCorrectAnswer = options[optIndex] || '';

        const record = {
          subject: subject.charAt(0).toUpperCase() + subject.slice(1).toLowerCase().replace('ict', 'ICT'),
          chapter: chapter.trim(),
          topic: topic.trim(),
          class: userClass,
          difficulty: difficulty.charAt(0).toUpperCase() + difficulty.slice(1).toLowerCase(),
          title: questionBangla.length > 50 ? questionBangla.substring(0, 47) + '...' : questionBangla,
          description: questionBangla,
          options: options.map(o => o.trim()),
          correctAnswer: resolvedCorrectAnswer.trim(),
          explanation: explanationBangla.trim(),
          timeLimit,
          points,
          tags: ['excel-import', worksheet.name.toLowerCase()],
          source: source.trim(),
          duplicateWarning
        };

        if (rowErrors.length > 0) {
          errors.push({ index: `Sheet: ${worksheet.name}, Row: ${rowNumber}`, error: rowErrors.join(' | ') });
        } else {
          questions.push(record);
        }
      });
    });

    res.json({
      success: true,
      totalQuestions: questions.length + errors.length,
      validQuestions: questions.length,
      invalidQuestions: errors.length,
      errors,
      preview: questions
    });

  } catch (err) {
    res.status(500).json({ success: false, message: 'Excel পার্সিং ব্যর্থ হয়েছে: ' + err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// 11. GET /api/admin/questions/excel-template
//     Serve download of question_excel_template.xlsx
// ══════════════════════════════════════════════════════════════════════════════
router.get('/excel-template', auth, requireContentAdmin, async (req, res) => {
  try {
    const templatePath = path.join(__dirname, '../../scripts/question_excel_template.xlsx');

    // Regenerate if not exist
    if (!fs.existsSync(templatePath)) {
      const { generateExcelTemplate } = await import('../../scripts/generateTemplate.js');
      await generateExcelTemplate(templatePath);
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=question_excel_template.xlsx');
    res.download(templatePath);
  } catch (err) {
    res.status(500).json({ success: false, message: 'টেমপ্লেট তৈরিতে ত্রুটি: ' + err.message });
  }
});

export default router;
