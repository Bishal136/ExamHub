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

const router = express.Router();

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

export default router;
