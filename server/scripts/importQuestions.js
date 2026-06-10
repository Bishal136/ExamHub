import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/examhub';

// Import Question Model
import Question from '../models/Question.js';

// Parse command line arguments
const args = {};
process.argv.slice(2).forEach(arg => {
  if (arg.startsWith('--')) {
    const [key, val] = arg.split('=');
    args[key.replace('--', '')] = val;
  }
});

const filePath = args.file;
const filterSubject = args.subject; // optional

if (!filePath) {
  console.error('Error: Please specify the JSON file path using --file=yourfile.json');
  process.exit(1);
}

const run = async () => {
  try {
    // 1. Read JSON file
    const absolutePath = path.resolve(filePath);
    if (!fs.existsSync(absolutePath)) {
      console.error(`Error: File not found at ${absolutePath}`);
      process.exit(1);
    }

    const rawData = fs.readFileSync(absolutePath, 'utf-8');
    const parsed = JSON.parse(rawData);
    const questionsArray = parsed.questions || parsed;

    if (!Array.isArray(questionsArray)) {
      console.error('Error: JSON data must contain an array of questions.');
      process.exit(1);
    }

    console.log(`Loaded ${questionsArray.length} questions from ${filePath}`);

    // 2. Connect to database
    console.log('Connecting to database...');
    await mongoose.connect(MONGODB_URI);
    console.log('Database connection successful.');

    // 3. Process & Validate
    let insertedCount = 0;
    let failedCount = 0;
    let duplicateCount = 0;
    const subjectCounts = {};
    const errorsLog = [];

    const VALID_SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'Math', 'ICT'];
    const DIFFICULTY_MAP = {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      Easy: 'Easy',
      Medium: 'Medium',
      Hard: 'Hard'
    };

    console.log('\nProcessing questions...');

    for (let i = 0; i < questionsArray.length; i++) {
      const raw = questionsArray[i];

      // Resolve fields for both formats (manual JSON vs nested schema)
      const subjectRaw = raw.subject;
      const chapter = raw.chapter;
      const topic = raw.topic || 'General';
      const userClass = raw.class || '11th';
      const difficultyRaw = raw.difficulty || 'medium';
      
      const questionBangla = raw.questionBangla || (raw.question && raw.question.bangla);
      const questionEnglish = raw.questionEnglish || (raw.question && raw.question.english);
      
      const optionsRaw = raw.options;
      const correctAnswerKey = raw.correctAnswer; // e.g. "B"
      
      const explanationBangla = raw.explanationBangla || (raw.explanation && raw.explanation.bangla) || '';
      const timeLimit = parseInt(raw.timeLimit) || 60;
      const tags = raw.tags || [];
      const source = raw.source || '';

      // Check subject filter if specified via CLI
      if (filterSubject && subjectRaw.toLowerCase() !== filterSubject.toLowerCase()) {
        continue;
      }

      // Format subject
      let subject = subjectRaw ? (subjectRaw.charAt(0).toUpperCase() + subjectRaw.slice(1).toLowerCase()) : '';
      if (subject === 'Ict') subject = 'ICT';

      const validationErrors = [];

      // Validation
      if (!subject || !VALID_SUBJECTS.includes(subject)) {
        validationErrors.push(`Invalid subject: ${subjectRaw}`);
      }
      if (!chapter) validationErrors.push('Missing chapter');
      if (!questionBangla) validationErrors.push('Missing question description in Bangla');
      if (!Array.isArray(optionsRaw) || optionsRaw.length < 2) {
        validationErrors.push('Options must be an array with at least 2 items');
      }
      if (!correctAnswerKey) {
        validationErrors.push('Missing correctAnswer key (e.g. A, B, C, D)');
      }

      if (validationErrors.length > 0) {
        failedCount++;
        errorsLog.push({ index: i, question: questionBangla || 'Unknown', errors: validationErrors });
        continue;
      }

      // Map options
      let options = [];
      let correctAnswerText = '';

      if (optionsRaw.every(o => typeof o === 'string')) {
        options = optionsRaw;
        correctAnswerText = correctAnswerKey; // if options are simple strings, correctAnswer is the option text itself
      } else {
        // Options are objects: { key, text, textBangla }
        options = optionsRaw.map(o => o.textBangla || o.text);
        const correctOpt = optionsRaw.find(o => o.key === correctAnswerKey);
        if (correctOpt) {
          correctAnswerText = correctOpt.textBangla || correctOpt.text;
        } else {
          // Fallback if not matching key
          correctAnswerText = correctAnswerKey;
        }
      }

      // Check for duplicate (similar question description already in database)
      const existing = await Question.findOne({
        subject,
        chapter,
        description: questionBangla.trim()
      });

      if (existing) {
        duplicateCount++;
        continue;
      }

      // Map to project Question schema
      try {
        const title = questionBangla.length > 50 ? questionBangla.substring(0, 47) + '...' : questionBangla;
        const newQ = new Question({
          title: title.trim(),
          description: questionBangla.trim(),
          subject,
          chapter: chapter.trim(),
          topic: topic.trim(),
          difficulty: DIFFICULTY_MAP[difficultyRaw] || 'Medium',
          timeLimit,
          options: options.map(o => o.trim()),
          correctAnswer: correctAnswerText.trim(),
          explanation: explanationBangla.trim(),
          tags,
          source: source.trim(),
          status: 'draft' // Default status is draft
        });

        await newQ.save();
        insertedCount++;
        subjectCounts[subject] = (subjectCounts[subject] || 0) + 1;

        // Print progress
        process.stdout.write(`\rSuccess: ${insertedCount} | Failed: ${failedCount} | Duplicates: ${duplicateCount}`);
      } catch (err) {
        failedCount++;
        errorsLog.push({ index: i, question: questionBangla, errors: [err.message] });
      }
    }

    // Print summary report
    console.log('\n\n============= IMPORT SUMMARY REPORT =============');
    console.log(`Total questions processed : ${questionsArray.length}`);
    console.log(`Successfully inserted     : ${insertedCount}`);
    console.log(`Failed / Skipped          : ${failedCount}`);
    console.log(`Duplicate skipped         : ${duplicateCount}`);
    console.log('\n--- Breakdown By Subject ---');
    Object.entries(subjectCounts).forEach(([sub, count]) => {
      console.log(`- ${sub}: ${count}`);
    });

    if (errorsLog.length > 0) {
      console.log('\n--- Errors Log (First 10) ---');
      errorsLog.slice(0, 10).forEach(log => {
        console.log(`Row ${log.index}: "${log.question.substring(0, 40)}..."`);
        log.errors.forEach(err => console.log(`  -> ${err}`));
      });
    }
    console.log('=================================================');

    await mongoose.connection.close();
    console.log('Database connection closed.');
    process.exit(0);

  } catch (err) {
    console.error('Import failed:', err);
    process.exit(1);
  }
};

run();
