import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import Timer from '../common/Timer';
import { Clock, CheckCircle2, XCircle, Award, Loader, ArrowRight, BookOpen, AlertCircle, Sparkles } from 'lucide-react';

const QuestionRoom = () => {
  const { user, activeSession, leaveSession, submitAnswer, matchStatus } = useApp();
  const [selectedOption, setSelectedOption] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  const session = activeSession;
  if (!session) return null;

  const question = session.questionId;
  const maxTime = question?.timeLimit || 60;

  // Countdown timer effect
  useEffect(() => {
    if (session.status !== 'active' || !session.startedAt) return;

    const calculateTimeLeft = () => {
      const startTime = new Date(session.startedAt).getTime();
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      const remaining = Math.max(0, maxTime - elapsed);
      return remaining;
    };

    // Initialize timer
    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      const remaining = calculateTimeLeft();
      setTimeLeft(remaining);
      
      if (remaining <= 0) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [session.status, session.startedAt, maxTime]);

  // Handle local state reset when session ID changes
  useEffect(() => {
    setSelectedOption('');
    setHasSubmitted(false);
    
    // Check if user already submitted (e.g. on page refresh/re-join)
    const myData = session.students.find(s => s.studentId === user._id);
    if (myData && myData.answer) {
      setSelectedOption(myData.answer);
      setHasSubmitted(true);
    }
  }, [session._id, user._id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedOption || hasSubmitted) return;
    submitAnswer(selectedOption);
    setHasSubmitted(true);
  };

  const getAvatarClass = (avatarName) => {
    const num = avatarName?.replace('avatar', '') || '1';
    return `avatar-gradient-${num}`;
  };

  const getSubjectColor = (subject) => {
    switch (subject) {
      case 'Physics': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'Chemistry': return 'bg-violet-500/10 text-violet-400 border-violet-500/20';
      case 'Biology': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'Math': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'ICT': return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      default: return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
    }
  };

  // Find user's specific submission details
  const myParticipation = session.students.find(s => s.studentId === user._id);

  // Play Active solve screen
  if (session.status === 'active') {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
          
          {/* Left / Mid Col: Solve Arena */}
          <div className="lg:col-span-3 space-y-6">
            
            {/* Header info card */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900/40 p-4.5 rounded-2xl border border-white/5">
              <div className="flex items-center gap-3">
                <span className={`inline-flex px-3 py-1 rounded-xl text-xs font-bold border ${getSubjectColor(question?.subject)}`}>
                  {question?.subject}
                </span>
                <span className="text-xs text-gray-400 font-semibold">অধ্যায়: {question?.chapter}</span>
                <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-lg border font-black ${
                  question?.difficulty === 'Easy' 
                    ? 'border-emerald-500/20 text-emerald-400 bg-emerald-500/5'
                    : question?.difficulty === 'Hard'
                      ? 'border-rose-500/20 text-rose-400 bg-rose-500/5'
                      : 'border-amber-500/20 text-amber-400 bg-amber-500/5'
                }`}>
                  {question?.difficulty}
                </span>
              </div>
              
              {/* Radial Timer component */}
              <Timer timeLeft={timeLeft} maxTime={maxTime} />
            </div>

            {/* Question Box */}
            <div className="glass-panel p-6 sm:p-8 rounded-3xl relative overflow-hidden shadow-xl">
              <div className="absolute top-0 left-0 w-2 h-full bg-indigo-500" />
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mb-3 flex items-start gap-2.5">
                <BookOpen className="w-6 h-6 text-indigo-400 shrink-0 mt-0.5" />
                <span>{question?.title}</span>
              </h2>
              <div className="text-gray-300 text-sm sm:text-base leading-relaxed pl-8">
                {question?.description}
              </div>
            </div>

            {/* Options Selection Box */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {question?.options.map((option, idx) => {
                  const isSelected = selectedOption === option;
                  const optionLetters = ['ক', 'খ', 'গ', 'ঘ'];
                  
                  return (
                    <div
                      key={idx}
                      onClick={() => !hasSubmitted && setSelectedOption(option)}
                      className={`glass-panel p-5 rounded-2xl border flex items-center justify-between transition-all duration-200 shadow-md ${
                        hasSubmitted 
                          ? 'opacity-80' 
                          : 'cursor-pointer hover:border-indigo-500/35 hover:bg-white/3'
                      } ${
                        isSelected 
                          ? 'border-indigo-500 bg-indigo-500/5 shadow-indigo-500/5' 
                          : 'border-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black transition-all ${
                          isSelected 
                            ? 'bg-indigo-500 text-white' 
                            : 'bg-white/5 text-gray-400 group-hover:text-white'
                        }`}>
                          {optionLetters[idx] || (idx + 1)}
                        </span>
                        <span className="text-sm font-bold text-white leading-tight">{option}</span>
                      </div>
                      
                      <div className={`w-4.5 h-4.5 rounded-full border transition-all flex items-center justify-center ${
                        isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-white/20'
                      }`}>
                        {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Submission Status or Trigger Button */}
              {hasSubmitted ? (
                <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-bold flex items-center gap-2.5 justify-center">
                  <Loader className="w-4 h-4 animate-spin shrink-0" />
                  <span>উত্তর সাবমিট করা হয়েছে। প্রতিদ্বন্দ্বীদের শেষ করার জন্য অপেক্ষা করা হচ্ছে...</span>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={!selectedOption}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-black text-sm tracking-wider shadow-lg shadow-indigo-500/20 hover:shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  উত্তর জমা দিন (Submit)
                  <ArrowRight className="w-4.5 h-4.5" />
                </button>
              )}
            </form>

          </div>

          {/* Right Col: Competitors Status Pane */}
          <div className="glass-panel p-5.5 rounded-3xl shadow-xl space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-400 mb-2">প্রতিযোগী প্যানেল</h3>
            <div className="space-y-4">
              {session.students.map((student) => {
                const isMe = student.studentId === user._id;
                const answered = student.answer !== '';
                
                return (
                  <div 
                    key={student.studentId}
                    className={`flex items-center justify-between p-3 rounded-2xl transition-all border ${
                      isMe ? 'bg-indigo-500/5 border-indigo-500/25' : 'bg-slate-900/40 border-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-extrabold text-xs border border-white/10 ${getAvatarClass(student.avatar)}`}>
                        {student.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-xs font-black text-white leading-tight">
                          {student.name} {isMe && <span className="text-[9px] text-indigo-400 font-bold ml-1">(আমি)</span>}
                        </p>
                        <p className="text-[10px] text-gray-400 font-semibold">{isMe ? user.class : 'Class 11/12'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {answered ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-400 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/10">
                          সাবমিটেড
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 text-slate-500">
                          <Loader className="w-3 h-3 animate-spin" />
                          <span className="text-[10px] font-semibold">সমাধান করছে</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    );
  }

  // Session Completed state: Show Podium & Answers Review
  if (session.status === 'completed') {
    // Sort students by points awarded or rankings to present standings
    const rankedStudents = [...session.students].sort((a, b) => {
      // Correct solvers sorted by rank
      if (a.isCorrect && !b.isCorrect) return -1;
      if (!a.isCorrect && b.isCorrect) return 1;
      if (a.isCorrect && b.isCorrect) return (a.rank || 4) - (b.rank || 4);
      // Incorrect solvers sorted by time taken (lower first)
      return a.timeTaken - b.timeTaken;
    });

    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8 animate-float">
        
        {/* Results Title Card */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center p-3.5 bg-gradient-to-tr from-amber-400 to-yellow-500 rounded-2xl shadow-lg shadow-amber-500/20 mb-3">
            <Award className="h-7 w-7 text-slate-950" />
          </div>
          <h1 className="text-3xl font-black bg-gradient-to-r from-amber-200 via-yellow-100 to-white bg-clip-text text-transparent">
            ম্যাচের ফলাফল ও স্ট্যান্ডিংস
          </h1>
          <p className="text-gray-400 mt-1 text-xs font-semibold">সবাই সাবমিট করেছে অথবা সময় শেষ হয়েছে</p>
        </div>

        {/* Podium Standings */}
        <div className="glass-panel rounded-3xl overflow-hidden shadow-2xl">
          <div className="px-6 py-4.5 bg-white/2 border-b border-white/5 flex items-center justify-between">
            <h2 className="text-sm font-black text-white uppercase tracking-wider">ম্যাচ র্যাঙ্কিং তালিকা</h2>
            <span className="text-[10px] font-bold text-gray-400">৪ জন প্রতিযোগী</span>
          </div>

          <div className="divide-y divide-white/5">
            {rankedStudents.map((student, idx) => {
              const isMe = student.studentId === user._id;
              const hasRank = student.isCorrect && student.rank <= 3;
              
              return (
                <div 
                  key={student.studentId}
                  className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 transition-colors ${
                    isMe ? 'bg-indigo-500/3 border-y border-indigo-500/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Rank badge */}
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black ${
                      hasRank 
                        ? student.rank === 1
                          ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/15'
                          : student.rank === 2
                            ? 'bg-slate-300 text-slate-900 shadow-md shadow-slate-300/15'
                            : 'bg-amber-700 text-white shadow-md shadow-amber-700/15'
                        : 'bg-white/5 text-gray-500'
                    }`}>
                      {student.isCorrect ? (student.rank || idx + 1) : '-'}
                    </span>

                    {/* Avatar & Info */}
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-extrabold text-xs border border-white/10 ${getAvatarClass(student.avatar)}`}>
                        {student.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white flex items-center gap-1.5">
                          {student.name} 
                          {isMe && <span className="text-[9px] text-indigo-400 font-bold bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded-md">আমি</span>}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-gray-400 font-medium">
                          <span>সময়: {student.timeTaken}s</span>
                          <span>•</span>
                          <span>উত্তর: {student.answer || '[Timed Out]'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4.5 self-end sm:self-auto">
                    {/* Correct/Incorrect badge */}
                    <div className="flex items-center gap-1.5">
                      {student.isCorrect ? (
                        <div className="flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-500/5 border border-emerald-500/25 px-2 py-0.5 rounded-lg">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          সঠিক
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-xs font-bold text-rose-400 bg-rose-500/5 border border-rose-500/25 px-2 py-0.5 rounded-lg">
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                          ভুল
                        </div>
                      )}
                    </div>

                    {/* Points badge */}
                    <div className="text-right">
                      <p className="text-lg font-black text-indigo-400">+{student.pointsAwarded}</p>
                      <p className="text-[9px] uppercase tracking-wider text-gray-500 font-bold">পয়েন্ট অর্জিত</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Answers and Explanation Review panel */}
        <div className="glass-panel p-6 sm:p-8 rounded-3xl space-y-4">
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-400" />
            কুইজ উত্তরের সমাধান ও ব্যাখ্যা
          </h3>

          <div className="space-y-2">
            <p className="text-xs text-gray-400 font-semibold">প্রশ্ন শিরোনাম:</p>
            <p className="text-sm font-bold text-white">{question?.title}</p>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-gray-400 font-semibold">প্রশ্ন বিবরণ:</p>
            <p className="text-sm text-gray-300 leading-relaxed">{question?.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5 pt-3">
            <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
              <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1">সঠিক উত্তর</p>
              <p className="text-sm font-black text-emerald-300">{question?.correctAnswer}</p>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/20">
              <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider mb-1">আপনার উত্তর</p>
              <p className={`text-sm font-black ${myParticipation?.isCorrect ? 'text-emerald-300' : 'text-rose-400'}`}>
                {myParticipation?.answer || '[Timed Out]'}
              </p>
            </div>
          </div>
        </div>

        {/* Return Button */}
        <button
          onClick={leaveSession}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-extrabold text-sm tracking-wider shadow-lg shadow-indigo-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          ড্যাশবোর্ডে ফিরে যান (Return to Dashboard)
        </button>

      </div>
    );
  }

  // Waiting Screen
  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center space-y-6">
      <div className="inline-flex items-center justify-center p-4 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 mb-2">
        <Loader className="w-8 h-8 animate-spin text-indigo-400" />
      </div>
      <h3 className="text-2xl font-black text-white">রুম লোড হচ্ছে...</h3>
      <p className="text-xs text-gray-400 font-semibold">সেশন কনফিগারেশন করা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন।</p>
    </div>
  );
};

export default QuestionRoom;
