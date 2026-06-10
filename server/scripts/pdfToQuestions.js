import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pdf from 'pdf-parse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/examhub';

// Import Question Model
import Question from '../models/Question.js';

// Parse arguments
const args = {};
process.argv.slice(2).forEach(arg => {
  if (arg.startsWith('--')) {
    const [key, val] = arg.split('=');
    args[key.replace('--', '')] = val;
  }
});

const pdfPath = args.file;
const defaultSubject = args.subject || 'Physics';
const defaultChapter = args.chapter || 'সাধারণ অধ্যায়';
const defaultClass = args.class || '11th';
const defaultDifficulty = args.difficulty || 'Medium';

if (!pdfPath) {
  console.error('Error: Please specify the PDF file path using --file=yourfile.pdf');
  console.log('Usage: node scripts/pdfToQuestions.js --file=physics_q.pdf --subject=Physics --chapter=গতিবিদ্যা');
  process.exit(1);
}

// Map Bengali options to English keys
const OPTION_KEY_MAP = {
  'ক': 'A',
  'খ': 'B',
  'গ': 'C',
  'ঘ': 'D',
  'A': 'A',
  'B': 'B',
  'C': 'C',
  'D': 'D'
};

const run = async () => {
  try {
    const absolutePdfPath = path.resolve(pdfPath);
    if (!fs.existsSync(absolutePdfPath)) {
      console.error(`Error: PDF file not found at ${absolutePdfPath}`);
      process.exit(1);
    }

    // Load PDF config
    const configPath = path.join(__dirname, 'pdfConfig.json');
    let config = {
      questionPatterns: ["প্রশ্ন", "প্রঃ", "Q\\."],
      optionPatterns: ["\\(ক\\)", "\\(খ\\)", "\\(গ\\)", "\\(ঘ\\)"],
      answerPatterns: ["উত্তর:", "উত্তরঃ", "Ans:"],
      subjectMapping: { "পদার্থ": "Physics", "রসায়ন": "Chemistry", "জীব": "Biology", "গণিত": "Math" }
    };

    if (fs.existsSync(configPath)) {
      config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }

    console.log(`Reading PDF: ${pdfPath}...`);
    const dataBuffer = fs.readFileSync(absolutePdfPath);
    
    const parsedData = await pdf(dataBuffer);
    const text = parsedData.text;
    console.log(`Extracted text length: ${text.length} characters.`);

    // Auto-detect subject from filename or content
    let subject = defaultSubject;
    const filenameLower = path.basename(pdfPath).toLowerCase();
    for (const [key, value] of Object.entries(config.subjectMapping)) {
      if (filenameLower.includes(key.toLowerCase()) || text.substring(0, 1000).includes(key)) {
        subject = value;
        console.log(`Auto-detected subject: ${subject} from keyword "${key}"`);
        break;
      }
    }

    // Process text line-by-line or block-by-block to parse questions
    // Split by question pattern: e.g. "প্রশ্ন ১:", "প্রশ্ন ২:", "Q1.", "Q2."
    const qPatternStr = `(?:${config.questionPatterns.join('|')})\\s*[০-৯১-৯0-9]+[:\\.]?`;
    const qSplitRegex = new RegExp(`(${qPatternStr})`, 'g');

    const parts = text.split(qSplitRegex);
    const parsedQuestions = [];
    const errorLogs = [];

    // parts will be [non-question text, "প্রশ্ন ১:", "question text...", "প্রশ্ন ২:", "question text..."]
    for (let i = 1; i < parts.length; i += 2) {
      const qNumHeader = parts[i];
      const qContent = parts[i + 1] || '';

      // Parse question description, options, and answer
      // Options patterns: e.g. (ক), (খ), (গ), (ঘ) or A), B), C), D)
      const optRegexes = config.optionPatterns.map(p => new RegExp(p));
      
      let questionDesc = '';
      const options = [];
      let answerKey = '';

      // Find where options start
      let firstOptIdx = -1;
      let optPositions = [];

      config.optionPatterns.forEach((pattern, optIdx) => {
        const regex = new RegExp(pattern);
        const match = qContent.match(regex);
        if (match && match.index !== undefined) {
          optPositions.push({ idx: optIdx, pos: match.index, length: match[0].length });
        }
      });

      // Sort option matches by position in text
      optPositions.sort((a, b) => a.pos - b.pos);

      if (optPositions.length > 0) {
        firstOptIdx = optPositions[0].pos;
        questionDesc = qContent.substring(0, firstOptIdx).trim();

        // Extract options text
        for (let j = 0; j < optPositions.length; j++) {
          const currentOpt = optPositions[j];
          const start = currentOpt.pos + currentOpt.length;
          const end = (j + 1 < optPositions.length) ? optPositions[j + 1].pos : qContent.length;
          
          let optText = qContent.substring(start, end).trim();
          
          // Clean answer details from the last option text if present
          const ansPattern = new RegExp(`(?:${config.answerPatterns.join('|')})\\s*([ক-ঘA-Da-d()\\s]+)`);
          const ansMatch = optText.match(ansPattern);
          if (ansMatch) {
            optText = optText.substring(0, ansMatch.index).trim();
            const matchedKey = ansMatch[1].replace(/[()\s]/g, '');
            answerKey = OPTION_KEY_MAP[matchedKey] || matchedKey;
          }

          options.push({
            key: OPTION_KEY_MAP[String.fromCharCode(65 + currentOpt.idx)] || String.fromCharCode(65 + currentOpt.idx),
            text: optText
          });
        }
      } else {
        questionDesc = qContent.trim();
      }

      // If no answer found in last option, search general block
      if (!answerKey) {
        const ansPattern = new RegExp(`(?:${config.answerPatterns.join('|')})\\s*([ক-ঘA-Da-d()\\s]+)`);
        const ansMatch = qContent.match(ansPattern);
        if (ansMatch) {
          const matchedKey = ansMatch[1].replace(/[()\s]/g, '');
          answerKey = OPTION_KEY_MAP[matchedKey] || matchedKey;
        }
      }

      // Cleanup question description
      questionDesc = questionDesc.replace(/[\n\r]+/g, ' ').trim();

      // Basic validations
      const validationErrors = [];
      if (questionDesc.length < 10) {
        validationErrors.push('Question text is too short (< 10 chars)');
      }
      if (options.length !== 4) {
        validationErrors.push(`Must have exactly 4 options, found ${options.length}`);
      }
      if (!answerKey) {
        validationErrors.push('Correct answer not found/marked');
      }

      if (validationErrors.length > 0) {
        errorLogs.push({
          header: qNumHeader,
          content: qContent.substring(0, 100) + '...',
          errors: validationErrors
        });
      } else {
        parsedQuestions.push({
          subject,
          chapter: defaultChapter,
          topic: 'General',
          class: defaultClass,
          difficulty: defaultDifficulty,
          title: questionDesc.length > 50 ? questionDesc.substring(0, 47) + '...' : questionDesc,
          description: questionDesc,
          options: options.map(o => o.text),
          correctAnswer: options.find(o => o.key === answerKey)?.text || answerKey,
          explanation: '',
          tags: ['pdf-import', subject.toLowerCase()]
        });
      }
    }

    // Write output to extracted_questions.json
    const outputPath = path.join(__dirname, 'extracted_questions.json');
    fs.writeFileSync(outputPath, JSON.stringify(parsedQuestions, null, 2));

    // Write errors to error.log
    const errorLogPath = path.join(__dirname, 'error.log');
    let errText = `--- PDF Parsing Errors Log (${new Date().toISOString()}) ---\n`;
    errorLogs.forEach(log => {
      errText += `Header: ${log.header}\nContent Preview: ${log.content}\nErrors:\n`;
      log.errors.forEach(e => errText += `  - ${e}\n`);
      errText += '------------------------------------\n';
    });
    fs.writeFileSync(errorLogPath, errText);

    console.log('\n--- PDF PARSING REPORT ---');
    console.log(`Parsed Questions (Valid)  : ${parsedQuestions.length}`);
    console.log(`Failed/Invalid Questions   : ${errorLogs.length}`);
    console.log(`Valid questions saved to  : ${outputPath}`);
    console.log(`Errors logged to          : ${errorLogPath}`);
    console.log('\nPreview of first parsed question:');
    if (parsedQuestions.length > 0) {
      console.log(JSON.stringify(parsedQuestions[0], null, 2));
    }
    console.log('---------------------------');

    // Mongoose insertion if --insert is provided
    if (process.argv.includes('--insert')) {
      console.log('Connecting to database for insertion...');
      await mongoose.connect(MONGODB_URI);
      
      let inserted = 0;
      let skipped = 0;

      for (const q of parsedQuestions) {
        // Check for duplicates
        const exists = await Question.findOne({ subject: q.subject, description: q.description });
        if (exists) {
          skipped++;
          continue;
        }
        const newQ = new Question(q);
        await newQ.save();
        inserted++;
      }

      console.log(`DB Insertion: Successfully saved ${inserted} questions, skipped ${skipped} duplicates.`);
      await mongoose.connection.close();
    } else {
      console.log('Note: To directly save these questions to MongoDB, run with the --insert flag.');
    }

    process.exit(0);

  } catch (err) {
    console.error('PDF parsing failed:', err);
    process.exit(1);
  }
};

run();
