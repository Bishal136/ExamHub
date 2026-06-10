import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Question from '../models/Question.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/examhub';

const sampleQuestions = [
  // ─── PHYSICS (5 questions) ──────────────────────────────────────────────────
  {
    title: 'গতিশীল বস্তুর সরণ',
    description: 'একটি বস্তু স্থির অবস্থা থেকে 2 m/s² সুষম ত্বরণে চলতে শুরু করলে, ৫ম সেকেন্ডে বস্তুটির অতিক্রান্ত দূরত্ব কত হবে?',
    subject: 'Physics',
    chapter: 'গতিবিদ্যা (Motion)',
    topic: 'সরলরেখায় গতি',
    difficulty: 'Medium',
    class: '11th',
    timeLimit: 90,
    options: ['5 m', '9 m', '10 m', '25 m'],
    correctAnswer: '9 m',
    explanation: 'সপ্তম/তম সেকেন্ডের অতিক্রান্ত দূরত্বের সূত্র: s_t = u + 0.5 * a * (2t - 1)। এখানে u = 0, a = 2, t = 5। অতএব s_5 = 0 + 0.5 * 2 * (2*5 - 1) = 9 m।',
    tags: ['motion', 'kinematics', 'physics-hsc']
  },
  {
    title: 'তড়িৎ ধারকত্ব',
    description: 'দুটি ধারকের ধারকত্ব যথাক্রমে 3μF এবং 6μF। এদেরকে শ্রেণী সমবায়ে সংযুক্ত করলে তুল্য ধারকত্ব কত হবে?',
    subject: 'Physics',
    chapter: 'স্থির তড়িৎ (Static Electricity)',
    topic: 'ধারক ও ধারকত্ব',
    difficulty: 'Easy',
    class: '12th',
    timeLimit: 60,
    options: ['2 μF', '4.5 μF', '9 μF', '18 μF'],
    correctAnswer: '2 μF',
    explanation: 'শ্রেণী সমবায়ের তুল্য ধারকত্ব: 1/C_s = 1/C_1 + 1/C_2 = 1/3 + 1/6 = 3/6 = 1/2। অতএব C_s = 2 μF।',
    tags: ['electricity', 'capacitor', 'electrostatics']
  },
  {
    title: 'তড়িৎ প্রবাহের তাপীয় ক্রিয়া',
    description: 'একটি পরিবাহীর রোধ অর্ধেক এবং তড়িৎ প্রবাহ দ্বিগুণ করা হলে উৎপন্ন তাপের কী পরিবর্তন হবে?',
    subject: 'Physics',
    chapter: 'চল তড়িৎ (Current Electricity)',
    topic: 'জুলের তাপীয় সূত্র',
    difficulty: 'Medium',
    class: '12th',
    timeLimit: 75,
    options: ['অর্ধেক হবে', 'দ্বিগুণ হবে', 'চারগুণ হবে', 'একই থাকবে'],
    correctAnswer: 'দ্বিগুণ হবে',
    explanation: 'জুলের সূত্রানুসারে, H = I²Rt। নতুন তাপ H\' = (2I)² * (R/2) * t = 4I² * R/2 * t = 2 I²Rt = 2H। অর্থাৎ তাপ দ্বিগুণ হবে।',
    tags: ['electricity', 'heating-effect', 'current']
  },
  {
    title: 'মহাকর্ষীয় বিভব ও প্রাবল্য',
    description: 'পৃথিবীর কেন্দ্রে কোনো বস্তুর ওজন কত হবে?',
    subject: 'Physics',
    chapter: 'মহাকর্ষ ও অভিকর্ষ (Gravitation)',
    topic: 'অভিকর্ষজ ত্বরণ',
    difficulty: 'Easy',
    class: '11th',
    timeLimit: 45,
    options: ['ভূপৃষ্ঠের ওজনের সমান', 'অসীম', 'শূন্য', 'ভূপৃষ্ঠের ওজনের অর্ধেক'],
    correctAnswer: 'শূন্য',
    explanation: 'পৃথিবীর কেন্দ্রে অভিকর্ষজ ত্বরণ g = 0। যেহেতু ওজন W = mg, তাই পৃথিবীর কেন্দ্রে বস্তুর ওজন শূন্য হবে।',
    tags: ['gravity', 'earth-center', 'weight']
  },
  {
    title: 'স্প্রিং এর ধ্রুবক ও কাজ',
    description: 'একটি স্প্রিংকে 10 cm সংকুচিত করতে 50 J কাজ করতে হয়। স্প্রিংটির বল ধ্রুবক (k) কত?',
    subject: 'Physics',
    chapter: 'কাজ, শক্তি ও ক্ষমতা (Work, Energy & Power)',
    topic: 'স্প্রিং শক্তি',
    difficulty: 'Hard',
    class: '11th',
    timeLimit: 120,
    options: ['500 N/m', '1000 N/m', '5000 N/m', '10000 N/m'],
    correctAnswer: '10000 N/m',
    explanation: 'কাজ W = 0.5 * k * x²। এখানে W = 50 J, x = 10 cm = 0.1 m। অতএব 50 = 0.5 * k * (0.1)² => k = 100 / 0.01 = 10000 N/m।',
    tags: ['spring', 'work', 'energy']
  },

  // ─── CHEMISTRY (5 questions) ────────────────────────────────────────────────
  {
    title: 'রাসায়নিক বন্ধনের প্রকৃতি',
    description: 'নিচের কোন অণুতে দ্বিপোল মোমেন্ট বা পোলারিটি সবচেয়ে বেশি?',
    subject: 'Chemistry',
    chapter: 'রাসায়নিক বন্ধন (Chemical Bond)',
    topic: 'পোলারিটি',
    difficulty: 'Medium',
    class: '11th',
    timeLimit: 60,
    options: ['H2O', 'HF', 'NH3', 'HCl'],
    correctAnswer: 'HF',
    explanation: 'তড়িৎ ঋণাত্মকতার পার্থক্য যত বেশি হবে, পোলারিটি বা দ্বিপোল মোমেন্ট তত বেশি হবে। F এর তড়িৎ ঋণাত্মকতা ৪.০ এবং H এর ২.১, পার্থক্য ১.৯ যা সবচেয়ে বেশি।',
    tags: ['chemical-bond', 'polarity', 'electronegativity']
  },
  {
    title: 'জৈব যৌগের নামকরণ',
    description: 'CH3-CH(CH3)-CH2-CH3 যৌগটির IUPAC নাম কী?',
    subject: 'Chemistry',
    chapter: 'জৈব রসায়ন (Organic Chemistry)',
    topic: 'ইউ প্যাক নামকরণ',
    difficulty: 'Easy',
    class: '12th',
    timeLimit: 45,
    options: ['আইসোবিউটেন', '২-মিথাইলবিউটেন', '৩-মিথাইলবিউটেন', 'পেন্টেন'],
    correctAnswer: '২-মিথাইলবিউটেন',
    explanation: 'প্রধান কার্বন শিকলে ৪টি কার্বন রয়েছে (বিউটেন)। ২ নম্বর কার্বনে একটি মিথাইল গ্রুপ যুক্ত আছে। তাই IUPAC নাম ২-মিথাইলবিউটেন।',
    tags: ['organic-chemistry', 'nomenclature', 'iupac']
  },
  {
    title: 'অ্যালকেনের বিক্রিয়া',
    description: 'সূর্যালোকের উপস্থিতিতে মিথেনের সাথে ক্লোরিনের প্রতিস্থাপন বিক্রিয়ায় শেষ উৎপাদ কোনটি?',
    subject: 'Chemistry',
    chapter: 'জৈব রসায়ন (Organic Chemistry)',
    topic: 'হ্যালোজেনেশন',
    difficulty: 'Medium',
    class: '12th',
    timeLimit: 60,
    options: ['CH3Cl', 'CH2Cl2', 'CHCl3', 'CCl4'],
    correctAnswer: 'CCl4',
    explanation: 'মিথেনের ক্লোরিনেশন বিক্রিয়ায় শেষ ধাপে ক্লোরোফর্ম ক্লোরিনের সাথে বিক্রিয়া করে কার্বন টেট্রাক্লোরাইড (CCl4) উৎপন্ন করে।',
    tags: ['organic-chemistry', 'alkane', 'substitution']
  },
  {
    title: 'হাইড্রোজেন বন্ধন',
    description: 'পানির অণুতে অক্সিজেন পরমাণুটি কোন সংকরায়ণ (hybridization) অবস্থায় থাকে?',
    subject: 'Chemistry',
    chapter: 'রাসায়নিক বন্ধন (Chemical Bond)',
    topic: 'সংকরায়ণ',
    difficulty: 'Medium',
    class: '11th',
    timeLimit: 60,
    options: ['sp', 'sp²', 'sp³', 'dsp²'],
    correctAnswer: 'sp³',
    explanation: 'পানির অণুতে অক্সিজেনের ২টি একক বন্ধন এবং ২টি মুক্ত জোড় ইলেকট্রন থাকে। সংকর অরবিটালের সংখ্যা ৪, তাই এটি sp³ সংকরায়ণ।',
    tags: ['hybridization', 'water', 'sp3']
  },
  {
    title: 'বাফার দ্রবণ',
    description: 'রক্তের pH নিয়ন্ত্রণের জন্য প্রধানত কোন বাফার সিস্টেম কাজ করে?',
    subject: 'Chemistry',
    chapter: 'রাসায়নিক পরিবর্তন (Chemical Change)',
    topic: 'বাফার দ্রবণ',
    difficulty: 'Hard',
    class: '11th',
    timeLimit: 90,
    options: ['অ্যাসিটেট বাফার', 'ফসফেট বাফার', 'বাইকার্বনেট বাফার', 'প্রোটিন বাফার'],
    correctAnswer: 'বাইকার্বনেট বাফার',
    explanation: 'রক্তের pH (৭.৪০) ধ্রুবক রাখতে প্রধান ভূমিকা পালন করে বাইকার্বনেট বাফার সিস্টেম (H2CO3 / HCO3-)।',
    tags: ['buffer', 'blood-ph', 'chemical-equilibrium']
  },

  // ─── BIOLOGY (5 questions) ──────────────────────────────────────────────────
  {
    title: 'কোষ বিভাজন',
    description: 'কোষ বিভাজনের কোন ধাপে ক্রোমোজোমগুলো সর্বাধিক খাটো ও মোটা দেখায়?',
    subject: 'Biology',
    chapter: 'কোষ বিভাজন (Cell Division)',
    topic: 'মাইটোসিস',
    difficulty: 'Easy',
    class: '11th',
    timeLimit: 45,
    options: ['প্রোফেজ', 'মেটাফেজ', 'অ্যানাফেজ', 'টেলোফেজ'],
    correctAnswer: 'মেটাফেজ',
    explanation: 'মেটাফেজ ধাপে ক্রোমোজোমের ঘনীভবন বা সুপারকয়েলড অবস্থা সর্বোচ্চ হয়, যার ফলে এগুলো সবচেয়ে খাটো ও মোটা দেখায়।',
    tags: ['cell-division', 'mitosis', 'metaphase']
  },
  {
    title: 'ডিএনএ এর গঠন',
    description: 'DNA ডাবল হেলিক্সের এক প্যাঁচের দৈর্ঘ্য কত?',
    subject: 'Biology',
    chapter: 'কোষ ও এর গঠন (Cell & its Structure)',
    topic: 'ডিএনএ',
    difficulty: 'Medium',
    class: '11th',
    timeLimit: 60,
    options: ['20 Å', '34 Å', '3.4 Å', '36 Å'],
    correctAnswer: '34 Å',
    explanation: 'DNA-এর একটি পূর্ণ ঘূর্ণন বা প্যাঁচের দৈর্ঘ্য ৩৪ অ্যাংস্ট্রম (34 Å) এবং এতে ১০ জোড়া নিউক্লিওটাইড থাকে।',
    tags: ['dna', 'double-helix', 'cell-biology']
  },
  {
    title: 'জিনতত্ত্ব ও মেন্ডেলের সূত্র',
    description: 'মেন্ডেলের দ্বিতীয় সূত্রের ফিনোটাইপিক অনুপাত কত?',
    subject: 'Biology',
    chapter: 'জিনতত্ত্ব ও বিবর্তন (Genetics & Evolution)',
    topic: 'মেন্ডেলের সূত্র',
    difficulty: 'Easy',
    class: '12th',
    timeLimit: 45,
    options: ['৩:১', '১:২:১', '৯:৩:৩:১', '৯:৭'],
    correctAnswer: '৯:৩:৩:১',
    explanation: 'দ্বিসংকর ক্রসের ক্ষেত্রে মেন্ডেলের ২য় সূত্রের সাধারণ ফিনোটাইপিক অনুপাত ৯:৩:৩:১ হয়।',
    tags: ['genetics', 'mendel-law', 'ratio']
  },
  {
    title: 'মানব শারীরতত্ত্ব',
    description: 'মানুষের হৃদপিণ্ডের স্বাভাবিক পেসমেকার (Pacemaker) কোনটি?',
    subject: 'Biology',
    chapter: 'রক্ত ও সঞ্চালন (Blood & Circulation)',
    topic: 'হৃদপিণ্ড',
    difficulty: 'Easy',
    class: '12th',
    timeLimit: 45,
    options: ['AV নোড', 'SA নোড', 'পারকিনজি তন্তু', 'বান্ডল অব হিস'],
    correctAnswer: 'SA নোড',
    explanation: 'সাইনোট্রিয়াল নোড (SA Node) হৃদপিণ্ডের ডান অলিন্দে থাকে এবং এটি স্বয়ংক্রিয়ভাবে স্পন্দন তৈরি করে বলে একে প্রাকৃতিক পেসমেকার বলে।',
    tags: ['heart', 'pacemaker', 'circulation']
  },
  {
    title: 'শ্বসন ও শক্তির রূপান্তর',
    description: 'সবাত শ্বসনে এক অণু গ্লুকোজ জারণে মোট কত অণু ATP উৎপন্ন হয় (আধুনিক হিসাব মতে)?',
    subject: 'Biology',
    chapter: 'উদ্ভিদ শারীরতত্ত্ব (Plant Physiology)',
    topic: 'শ্বসন',
    difficulty: 'Hard',
    class: '11th',
    timeLimit: 90,
    options: ['৩৮টি', '৩৬টি', '৩২টি', '৩০টি'],
    correctAnswer: '৩৬টি',
    explanation: 'আধুনিক হিসাব মতে সবাত শ্বসনে গ্লুকোজ জারণের ফলে নেট ৩৬টি (বা নতুন মতে ৩০-৩২টি) ATP অণু উৎপন্ন হয়ে থাকে। পূর্বের তাত্ত্বিক হিসাব ছিল ৩৮টি।',
    tags: ['respiration', 'atp', 'metabolism']
  },

  // ─── MATH (5 questions) ─────────────────────────────────────────────────────
  {
    title: 'ত্রিকোণমিতি মান নির্ণয়',
    description: 'sin(75°) এর মান নিচের কোনটি?',
    subject: 'Math',
    chapter: 'ত্রিকোণমিতি (Trigonometry)',
    topic: 'সংযুক্ত কোণ',
    difficulty: 'Medium',
    class: '11th',
    timeLimit: 90,
    options: ['(√3 + 1) / 2√2', '(√3 - 1) / 2√2', '(√3 + 1) / 2', '(√3 - 1) / 2'],
    correctAnswer: '(√3 + 1) / 2√2',
    explanation: 'sin(75°) = sin(45° + 30°) = sin45°cos30° + cos45°sin30° = (1/√2)*(√3/2) + (1/√2)*(1/2) = (√3 + 1) / 2√2।',
    tags: ['trigonometry', 'sine-value', 'angles']
  },
  {
    title: 'ক্যালকুলাস অন্তরীকরণ',
    description: 'y = ln(sec x + tan x) হলে dy/dx এর মান কত?',
    subject: 'Math',
    chapter: 'ক্যালকুলাস (Calculus)',
    topic: 'অন্তরীকরণ',
    difficulty: 'Hard',
    class: '12th',
    timeLimit: 100,
    options: ['sec x', 'tan x', 'sec x + tan x', '1 / (sec x + tan x)'],
    correctAnswer: 'sec x',
    explanation: 'dy/dx = [1 / (sec x + tan x)] * d/dx (sec x + tan x) = [sec x * tan x + sec² x] / (sec x + tan x) = [sec x (tan x + sec x)] / (sec x + tan x) = sec x।',
    tags: ['calculus', 'differentiation', 'chain-rule']
  },
  {
    title: 'ম্যাট্রিক্সের নির্ণায়ক',
    description: 'একটি ৩x৩ ম্যাট্রিক্স A এর নির্ণায়কের মান |A| = 5 হলে, |2A| এর মান কত?',
    subject: 'Math',
    chapter: 'ম্যাট্রিক্স ও নির্ণায়ক (Matrix)',
    topic: 'নির্ণায়কের ধর্ম',
    difficulty: 'Medium',
    class: '11th',
    timeLimit: 75,
    options: ['10', '20', '40', '80'],
    correctAnswer: '40',
    explanation: 'nxn আকারের ম্যাট্রিক্সের ক্ষেত্রে, |kA| = k^n * |A|। এখানে n = 3, k = 2 এবং |A| = 5। অতএব |2A| = 2³ * 5 = 8 * 5 = 40।',
    tags: ['matrix', 'determinant', 'properties']
  },
  {
    title: 'যোগজীকরণ মৌলিক নিয়ম',
    description: '∫ (1/x) dx এর লিমিট e থেকে e² পর্যন্ত হলে যোগজটির মান কত?',
    subject: 'Math',
    chapter: 'ক্যালকুলাস (Calculus)',
    topic: 'যোগজীকরণ',
    difficulty: 'Easy',
    class: '12th',
    timeLimit: 60,
    options: ['1', 'e', '2', 'ln 2'],
    correctAnswer: '1',
    explanation: '∫ (1/x) dx = ln|x|। আপার লিমিট e² বসালে ln(e²) = 2 এবং লোয়ার লিমিট e বসালে ln(e) = 1। মান = 2 - 1 = 1।',
    tags: ['integration', 'definite-integral', 'calculus']
  },
  {
    title: 'জটিল সংখ্যার আর্গুমেন্ট',
    description: 'জটিল সংখ্যা z = -1 - i এর মুখ্য আর্গুমেন্ট (Principal Argument) কত?',
    subject: 'Math',
    chapter: 'জটিল সংখ্যা (Complex Number)',
    topic: 'আর্গুমেন্ট',
    difficulty: 'Medium',
    class: '12th',
    timeLimit: 90,
    options: ['π/4', '3π/4', '-3π/4', '-π/4'],
    correctAnswer: '-3π/4',
    explanation: 'এটি ৩য় চতুর্ভাগে অবস্থিত। মুখ্য আর্গুমেন্ট θ = -π + tan⁻¹(|y/x|) = -π + tan⁻¹(1) = -π + π/4 = -3π/4।',
    tags: ['complex-number', 'argument', 'trigonometry']
  }
];

const seed = async () => {
  try {
    console.log('Connecting to database...');
    await mongoose.connect(MONGODB_URI);
    console.log('Database connection successful.');

    // Check for clear flag
    const clearFlag = process.argv.includes('--clear');
    if (clearFlag) {
      console.log('Clearing existing questions...');
      const deleteResult = await Question.deleteMany({});
      console.log(`Deleted ${deleteResult.deletedCount} questions.`);
    }

    console.log(`Inserting ${sampleQuestions.length} sample questions...`);
    const inserted = await Question.insertMany(
      sampleQuestions.map(q => ({
        ...q,
        status: 'published',
        createdAt: new Date(),
        updatedAt: new Date()
      }))
    );

    console.log(`Successfully inserted ${inserted.length} questions.`);

    // Group count by subject
    const counts = {};
    inserted.forEach(q => {
      counts[q.subject] = (counts[q.subject] || 0) + 1;
    });

    console.log('\n--- Seeding Summary ---');
    Object.entries(counts).forEach(([sub, count]) => {
      console.log(`${sub}: ${count} questions`);
    });
    console.log('-----------------------');

    await mongoose.connection.close();
    console.log('Database connection closed.');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
};

seed();
