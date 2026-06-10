import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Trophy, Atom, FlaskConical, Dna, Calculator, Monitor, Play, Loader, ShieldAlert, Sparkles, X, User } from 'lucide-react';

const Dashboard = () => {
  const { user, findMatch, matchStatus, leaveSession, activeSession, getAuthHeaders, API_URL, setCurrentView } = useApp();
  const [miniLeaderboard, setMiniLeaderboard] = useState([]);
  const [miniLoading, setMiniLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState('');

  // Fetch mini leaderboard for sidebar
  useEffect(() => {
    const fetchMiniBoard = async () => {
      try {
        const res = await fetch(`${API_URL}/leaderboard/weekly`, {
          headers: getAuthHeaders()
        });
        const data = await res.json();
        if (data.success) {
          setMiniLeaderboard(data.leaderboard.slice(0, 5));
        }
      } catch (err) {
        console.error('Failed to fetch mini leaderboard:', err);
      } finally {
        setMiniLoading(false);
      }
    };
    fetchMiniBoard();
  }, []);

  const subjects = [
    { id: 'Physics', name: 'পদার্থবিজ্ঞান', eng: 'Physics', icon: Atom, color: 'from-blue-600 to-indigo-600', glow: 'shadow-blue-500/20', desc: 'গতিবিদ্যা, মহাকর্ষ, তড়িৎ রসায়ন' },
    { id: 'Chemistry', name: 'রসায়ন', eng: 'Chemistry', icon: FlaskConical, color: 'from-violet-600 to-purple-600', glow: 'shadow-violet-500/20', desc: 'জৈব রসায়ন, তড়িৎ রসায়ন, পর্যায় সারণি' },
    { id: 'Biology', name: 'জীববিজ্ঞান', eng: 'Biology', icon: Dna, color: 'from-emerald-600 to-teal-600', glow: 'shadow-emerald-500/20', desc: 'কোষ ও এর গঠন, শারীরতত্ত্ব, জিনতত্ত্ব' },
    { id: 'Math', name: 'উচ্চতর গণিত', eng: 'Math', icon: Calculator, color: 'from-rose-600 to-pink-600', glow: 'shadow-rose-500/20', desc: 'সরলরেখা, ক্যালকুলাস, ত্রিকোণমিতি' },
    { id: 'ICT', name: 'আইসিটি', eng: 'ICT', icon: Monitor, color: 'from-cyan-600 to-sky-600', glow: 'shadow-cyan-500/20', desc: 'HTML, সংখ্যা পদ্ধতি, সি প্রোগ্রামিং' }
  ];

  const handleStartMatch = (subId) => {
    setSelectedSubject(subId);
    findMatch(subId);
  };

  const getAvatarClass = (avatarName) => {
    const num = avatarName?.replace('avatar', '') || '1';
    return `avatar-gradient-${num}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 relative">
      {/* Background decoration */}
      <div className="absolute top-[10%] right-[10%] w-[35%] h-[35%] rounded-full bg-indigo-500/5 blur-[80px] pointer-events-none" />

      {/* Welcome & Banner */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl mb-8 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-indigo-400 animate-pulse" />
              <span className="text-xs font-bold text-indigo-300 uppercase tracking-widest bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
                {user.class} ({user.group})
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
              হ্যালো, <span className="text-indigo-300">{user.name}</span>!
            </h1>
            <p className="text-gray-400 mt-2 text-sm sm:text-base max-w-xl">
              বিজ্ঞান বিভাগে তোমার দক্ষতা প্রমাণের সেরা জায়গা। রিয়েল-টাইমে অন্য সহপাঠীদের সাথে দ্রুত ও নির্ভুল সমাধান করে লিডারবোর্ডে এগিয়ে যাও।
            </p>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-white/5 border border-white/5 px-6 py-4.5 rounded-2xl text-center">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">মোট স্কোর</p>
              <p className="text-2xl font-black text-amber-400">{user.points} pts</p>
            </div>
            <div className="bg-white/5 border border-white/5 px-6 py-4.5 rounded-2xl text-center">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">সমাধানকৃত</p>
              <p className="text-2xl font-black text-emerald-400">{user.totalSolved} টি</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Subject Cards & Mini Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Subject Selector */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white tracking-wide">ম্যাচ আরম্ভ করুন</h2>
            <span className="text-xs font-semibold text-gray-400">বিষয় নির্বাচন করো</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {subjects.map((sub) => {
              const IconComp = sub.icon;
              return (
                <div 
                  key={sub.id} 
                  onClick={() => handleStartMatch(sub.id)}
                  className="glass-panel p-5.5 rounded-2xl border border-white/5 hover:border-indigo-500/30 transition-all duration-300 hover:-translate-y-1.5 shadow-lg group cursor-pointer relative overflow-hidden"
                >
                  <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${sub.color} opacity-5 rounded-bl-full pointer-events-none group-hover:opacity-10 transition-opacity`} />
                  <div className="flex items-start gap-4">
                    <div className={`p-3 bg-gradient-to-tr ${sub.color} rounded-xl text-white shadow-lg ${sub.glow} group-hover:scale-110 transition-transform`}>
                      <IconComp className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-white group-hover:text-indigo-300 transition-colors">{sub.name}</h3>
                      <p className="text-xs text-gray-400 mt-1">{sub.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-white/5">
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest group-hover:text-indigo-400 transition-colors">খেলুন</span>
                    <Play className="w-3.5 h-3.5 text-gray-400 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              );
            })}

            {/* Global/Random matchmaking */}
            <div 
              onClick={() => handleStartMatch('')}
              className="glass-panel p-5.5 rounded-2xl border border-white/5 hover:border-violet-500/30 transition-all duration-300 hover:-translate-y-1.5 shadow-lg group cursor-pointer relative overflow-hidden bg-gradient-to-tr from-indigo-950/20 to-slate-900/40 sm:col-span-2"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-gradient-to-tr from-indigo-500 to-violet-600 rounded-xl text-white shadow-lg shadow-indigo-500/25 group-hover:scale-110 transition-transform">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white group-hover:text-indigo-300 transition-colors">র্যান্ডম কুইজ ম্যাচ</h3>
                    <p className="text-xs text-gray-400 mt-0.5">যেকোনো বিষয় থেকে ৪ জন শিক্ষার্থীর রিয়েল-টাইম যুদ্ধ</p>
                  </div>
                </div>
                <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-xs shadow-md shadow-indigo-500/10 cursor-pointer">
                  খুঁজুন
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Mini Leaderboard Sidebar */}
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-white tracking-wide">সাপ্তাহিক র্যাঙ্কিং</h2>
          
          <div className="glass-panel p-5 rounded-3xl space-y-4 shadow-xl">
            {miniLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader className="w-6 h-6 animate-spin text-indigo-500" />
              </div>
            ) : miniLeaderboard.length === 0 ? (
              <p className="text-center text-xs text-gray-400 py-6">এখনও কোনো ডেটা নেই</p>
            ) : (
              <div className="space-y-3">
                {miniLeaderboard.map((leader, idx) => (
                  <div 
                    key={leader.userId}
                    className="flex items-center justify-between p-2 rounded-xl bg-white/2 hover:bg-white/4 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-5.5 h-5.5 rounded-lg flex items-center justify-center text-[10px] font-black ${
                        idx === 0 
                          ? 'bg-amber-400/15 text-amber-400 border border-amber-400/25' 
                          : idx === 1 
                            ? 'bg-slate-300/15 text-slate-300 border border-slate-300/25'
                            : 'bg-white/5 text-gray-400'
                      }`}>
                        {idx + 1}
                      </span>
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white font-extrabold text-[10px] ${getAvatarClass(leader.avatar)}`}>
                        {leader.name.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-gray-200 line-clamp-1 max-w-[90px]">{leader.name}</span>
                    </div>
                    
                    <span className="text-xs font-black text-indigo-400">{leader.points} pts</span>
                  </div>
                ))}

                <button 
                  onClick={() => setCurrentView('leaderboard')}
                  className="w-full text-center text-xs text-indigo-400 hover:text-indigo-300 font-bold transition-all pt-2 block cursor-pointer"
                >
                  সব দেখুন
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Matchmaking Queue Overlay Panel */}
      {matchStatus === 'searching' && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md glass-panel-heavy rounded-3xl p-8 shadow-2xl relative border border-indigo-500/20 text-center animate-glow">
            {/* Upper cancel icon */}
            <button 
              onClick={leaveSession}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/5 hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center justify-center p-4 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 mb-4 animate-bounce">
              <Loader className="w-8 h-8 animate-spin text-indigo-400" />
            </div>

            <h3 className="text-2xl font-black text-white">প্রতিদ্বন্দ্বী খোঁজা হচ্ছে...</h3>
            <p className="text-xs text-gray-400 mt-2 font-semibold">
              বিষয়: <span className="text-indigo-400 font-bold">{selectedSubject ? subjects.find(s => s.id === selectedSubject)?.name : 'মিক্সড বিষয়'}</span>
            </p>

            {/* Slots visualization */}
            <div className="grid grid-cols-4 gap-3 my-8">
              {/* Slot 1: You */}
              <div className="flex flex-col items-center gap-1.5">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-xs border border-white/20 ring-4 ring-indigo-500/20 ${getAvatarClass(user.avatar)}`}>
                  {user.name.substring(0, 2).toUpperCase()}
                </div>
                <span className="text-[10px] font-black text-indigo-300 leading-tight line-clamp-1">আমি</span>
              </div>

              {/* Slots 2-4: Other competitors */}
              {Array.from({ length: 3 }).map((_, idx) => {
                const joinedStudent = activeSession.students[idx + 1]; // Offset by 1 (which is user)
                return (
                  <div key={idx} className="flex flex-col items-center gap-1.5">
                    {joinedStudent ? (
                      <>
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-xs border border-white/20 ring-4 ring-emerald-500/10 ${getAvatarClass(joinedStudent.avatar)}`}>
                          {joinedStudent.name.substring(0, 2).toUpperCase()}
                        </div>
                        <span className="text-[10px] font-black text-emerald-400 leading-tight line-clamp-1">{joinedStudent.name}</span>
                      </>
                    ) : (
                      <>
                        <div className="w-12 h-12 rounded-full border border-white/5 bg-slate-900/60 flex items-center justify-center">
                          <Loader className="w-4 h-4 text-slate-600 animate-spin" />
                        </div>
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">অপেক্ষা</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-gray-500 font-semibold mb-6">
              মোট ৪ জন প্রতিযোগী যুক্ত হলে কুইজ প্রতিযোগিতা শুরু হবে। ({activeSession.students.length}/4 জন যুক্ত)
            </p>

            <button
              onClick={leaveSession}
              className="px-6 py-2.5 rounded-xl border border-red-500/20 bg-red-500/5 hover:bg-red-500/15 text-red-400 hover:text-red-300 font-extrabold text-xs transition-all tracking-wider cursor-pointer"
            >
              ছেড়ে যান (Cancel)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
