import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const generateExcelTemplate = async (outputPath) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ExamHub Admin';
  workbook.lastModifiedBy = 'ExamHub Admin';
  workbook.created = new Date();
  workbook.modified = new Date();

  // ══════════════════════════════════════════════════════════════════════════════
  // SHEET 1: Instructions
  // ══════════════════════════════════════════════════════════════════════════════
  const instructionsSheet = workbook.addWorksheet('Instructions');
  instructionsSheet.views = [{ showGridLines: true }];

  instructionsSheet.columns = [
    { header: 'নিয়ম / Rule', key: 'rule', width: 25 },
    { header: 'বিস্তারিত বিবরণ / Details', key: 'details', width: 60 }
  ];

  const headerRow = instructionsSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F46E5' } // Indigo color
  };

  instructionsSheet.addRows([
    { rule: '১. বিষয় (Subject)', details: 'অবশ্যই Physics, Chemistry, Biology, Math, অথবা ICT হতে হবে (ড্রপডাউন থেকে নির্বাচন করুন)।' },
    { rule: '২. শ্রেণী (Class)', details: 'অবশ্যই 11th অথবা 12th হতে হবে (ড্রপডাউন থেকে নির্বাচন করুন)।' },
    { rule: '৩. লেভেল (Difficulty)', details: 'অবশ্যই Easy, Medium, অথবা Hard হতে হবে (ড্রপডাউন থেকে নির্বাচন করুন)।' },
    { rule: '৪. অপশনসমূহ (Options)', details: 'চারটি অপশনই (Option A, B, C, D) পূরণ করতে হবে।' },
    { rule: '৫. সঠিক উত্তর (Correct Answer)', details: 'অবশ্যই A, B, C, অথবা D হতে হবে (ড্রপডাউন থেকে নির্বাচন করুন)। এটি সঠিক অপশনের কী।' },
    { rule: '৬. সময়সীমা (Time Limit)', details: '১০ থেকে ৩০০ সেকেন্ডের মধ্যে একটি সংখ্যা হতে হবে (যেমন: ৬০, ১২০)।' },
    { rule: '৭. পয়েন্ট (Points)', details: 'সাধারণত ১০ পয়েন্ট রাখা হয়।' }
  ]);

  // Styling instruction rows
  for (let r = 2; r <= 8; r++) {
    instructionsSheet.getRow(r).getCell(1).font = { bold: true };
    instructionsSheet.getRow(r).alignment = { vertical: 'middle' };
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // SHEET 2: Questions Template
  // ══════════════════════════════════════════════════════════════════════════════
  const templateSheet = workbook.addWorksheet('Questions Template');
  templateSheet.views = [{ showGridLines: true }];

  const columns = [
    { header: 'Subject', key: 'subject', width: 15 },
    { header: 'Chapter', key: 'chapter', width: 18 },
    { header: 'Topic', key: 'topic', width: 15 },
    { header: 'Class', key: 'class', width: 10 },
    { header: 'Difficulty', key: 'difficulty', width: 12 },
    { header: 'Question (Bangla)', key: 'questionBangla', width: 40 },
    { header: 'Question (English) [Opt]', key: 'questionEnglish', width: 30 },
    { header: 'Option A', key: 'optionA', width: 15 },
    { header: 'Option B', key: 'optionB', width: 15 },
    { header: 'Option C', key: 'optionC', width: 15 },
    { header: 'Option D', key: 'optionD', width: 15 },
    { header: 'Correct Answer (A/B/C/D)', key: 'correctAnswer', width: 22 },
    { header: 'Explanation (Bangla) [Opt]', key: 'explanationBangla', width: 35 },
    { header: 'Time Limit (seconds)', key: 'timeLimit', width: 20 },
    { header: 'Points', key: 'points', width: 10 },
    { header: 'Source [Opt]', key: 'source', width: 15 }
  ];

  templateSheet.columns = columns;

  const tHeaderRow = templateSheet.getRow(1);
  tHeaderRow.height = 28;
  tHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  tHeaderRow.alignment = { vertical: 'middle', horizontal: 'center' };
  
  // Style each header cell with a premium dark blue shade
  columns.forEach((col, idx) => {
    const cell = tHeaderRow.getCell(idx + 1);
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' } // Slate-800
    };
  });

  // Pre-fill a sample row
  templateSheet.addRow({
    subject: 'Physics',
    chapter: 'গতিবিদ্যা',
    topic: 'সরলরেখায় গতি',
    class: '11th',
    difficulty: 'Medium',
    questionBangla: 'একটি বস্তু 5 m/s বেগে গতিশীল। 2 সেকেন্ড পর এর বেগ কত হবে যদি ত্বরণ 2 m/s² হয়?',
    questionEnglish: 'An object moves at 5 m/s. What will be its velocity after 2 seconds if acceleration is 2 m/s²?',
    optionA: '৭ মি/সে',
    optionB: '৯ মি/সে',
    optionC: '১০ মি/সে',
    optionD: '১৪ মি/সে',
    correctAnswer: 'B',
    explanationBangla: 'v = u + at সূত্র ব্যবহার করে, v = 5 + (2 × 2) = 9 m/s',
    timeLimit: 60,
    points: 10,
    source: 'HSC Physics Book'
  });

  // Set dropdown validations for columns on rows 2 to 100
  for (let r = 2; r <= 100; r++) {
    // Subject dropdown
    templateSheet.getCell(`A${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Physics,Chemistry,Biology,Math,ICT"'],
      showErrorMessage: true,
      errorTitle: 'অবৈধ বিষয়',
      error: 'অনুগ্রহ করে ড্রপডাউন থেকে সঠিক বিষয়টি নির্বাচন করুন।'
    };

    // Class dropdown
    templateSheet.getCell(`D${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"11th,12th"'],
      showErrorMessage: true,
      errorTitle: 'অবৈধ শ্রেণী',
      error: 'অনুগ্রহ করে 11th অথবা 12th নির্বাচন করুন।'
    };

    // Difficulty dropdown
    templateSheet.getCell(`E${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Easy,Medium,Hard"'],
      showErrorMessage: true,
      errorTitle: 'অবৈধ লেভেল',
      error: 'অনুগ্রহ করে Easy, Medium, অথবা Hard নির্বাচন করুন।'
    };

    // Correct Answer dropdown
    templateSheet.getCell(`L${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"A,B,C,D"'],
      showErrorMessage: true,
      errorTitle: 'অবৈধ উত্তর কী',
      error: 'সঠিক উত্তর অবশ্যই A, B, C, অথবা D হতে হবে।'
    };

    // Style row alignment
    templateSheet.getRow(r).alignment = { vertical: 'middle' };
  }

  await workbook.xlsx.writeFile(outputPath);
  console.log(`Excel template generated successfully at ${outputPath}`);
};

// If run directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dest = path.join(__dirname, 'question_excel_template.xlsx');
  generateExcelTemplate(dest).then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

export { generateExcelTemplate };
