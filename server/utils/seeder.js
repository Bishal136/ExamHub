import User from '../models/User.js';
import Question from '../models/Question.js';

export const seedDatabase = async () => {
  try {
    // 1. Seed Questions
    const questionCount = await Question.countDocuments();
    if (questionCount === 0) {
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
      console.log('Seeded initial questions successfully.');
    }

    // 2. Seed Users (Admin Tiers & Demo Students)
    const adminUser = await User.findOne({ role: 'super_admin' });
    if (!adminUser) {
      // Create Super Admin
      const superAdmin = new User({
        name: 'Super Admin',
        email: 'admin@examhub.com',
        password: 'adminpassword123',
        role: 'super_admin',
        class: '12th',
        avatar: 'avatar8'
      });
      await superAdmin.save();

      // Create Content Admin
      const contentAdmin = new User({
        name: 'Content Admin',
        email: 'content@examhub.com',
        password: 'contentpassword123',
        role: 'content_admin',
        class: '12th',
        avatar: 'avatar7'
      });
      await contentAdmin.save();

      // Create Moderator
      const moderator = new User({
        name: 'Moderator',
        email: 'moderator@examhub.com',
        password: 'moderatorpassword123',
        role: 'moderator',
        class: '11th',
        avatar: 'avatar6'
      });
      await moderator.save();

      // Create Demo Students if no students exist
      const studentCount = await User.countDocuments({ role: 'student' });
      if (studentCount === 0) {
        const demoStudents = [
          {
            name: 'রাফি হাসান',
            email: 'rafi@science.com',
            password: 'password123',
            role: 'student',
            class: '11th',
            avatar: 'avatar1',
            points: 350,
            totalSolved: 8,
            weekly: { points: 180, solved: 4 },
            monthly: { points: 350, solved: 8 }
          },
          {
            name: 'নাদিয়ার রহমান',
            email: 'nadia@science.com',
            password: 'password123',
            role: 'student',
            class: '12th',
            avatar: 'avatar2',
            points: 280,
            totalSolved: 6,
            weekly: { points: 120, solved: 3 },
            monthly: { points: 280, solved: 6 }
          },
          {
            name: 'আরিফ চৌধুরী',
            email: 'arif@science.com',
            password: 'password123',
            role: 'student',
            class: '12th',
            avatar: 'avatar3',
            points: 420,
            totalSolved: 10,
            weekly: { points: 220, solved: 5 },
            monthly: { points: 420, solved: 10 }
          },
          {
            name: 'সাদিয়া ইসলাম',
            email: 'sadia@science.com',
            password: 'password123',
            role: 'student',
            class: '11th',
            avatar: 'avatar4',
            points: 150,
            totalSolved: 3,
            weekly: { points: 70, solved: 1 },
            monthly: { points: 150, solved: 3 }
          }
        ];

        for (const s of demoStudents) {
          const student = new User(s);
          await student.save();
        }
      }

      console.log('Seeded admin roles and initial students.');
      console.log('--- ADMIN LOGINS ---');
      console.log('Super Admin: admin@examhub.com / adminpassword123');
      console.log('Content Admin: content@examhub.com / contentpassword123');
      console.log('Moderator: moderator@examhub.com / moderatorpassword123');
      console.log('--------------------');
    }
  } catch (err) {
    console.error('Error seeding database:', err);
  }
};
