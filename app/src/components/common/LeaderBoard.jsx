import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Trophy, Award, Calendar, BarChart3, Loader } from 'lucide-react';

const LeaderBoard = () => {
  const { getAuthHeaders, API_URL } = useApp();
  const [boardType, setBoardType] = useState('weekly'); // weekly, monthly, alltime
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/leaderboard/${boardType}`, {
          headers: getAuthHeaders()
        });
        const data = await res.json();
        if (data.success) {
          setLeaderboard(data.leaderboard);
        }
      } catch (err) {
        console.error('Error fetching leaderboard:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [boardType]);

  const getAvatarClass = (avatarName) => {
    const num = avatarName?.replace('avatar', '') || '1';
    return `avatar-gradient-${num}`;
  };

  // Split into top 3 and others
  const topThree = leaderboard.slice(0, 3);
  const podiumOrder = [];
  if (topThree[1]) podiumOrder.push({ ...topThree[1], pos: 2 }); // 2nd place on left
  if (topThree[0]) podiumOrder.push({ ...topThree[0], pos: 1 }); // 1st place in middle
  if (topThree[2]) podiumOrder.push({ ...topThree[2], pos: 3 }); // 3rd place on right

  const remaining = leaderboard.slice(3);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Title */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-amber-500 to-yellow-500 rounded-2xl shadow-lg shadow-amber-500/20">
            <Trophy className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-white">সেরা শিক্ষার্থীদের তালিকা</h1>
            <p className="text-gray-400 text-xs mt-0.5">সবচেয়ে দ্রুত এবং নির্ভুলভাবে প্রশ্ন সমাধানকারী মেধাবীরা</p>
          </div>
        </div>

        {/* Board Toggle Buttons */}
        <div className="flex items-center gap-1 bg-slate-900/60 p-1 rounded-xl border border-white/5">
          <button
            onClick={() => setBoardType('weekly')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              boardType === 'weekly'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            সাপ্তাহিক
          </button>
          <button
            onClick={() => setBoardType('monthly')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              boardType === 'monthly'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            মাসিক
          </button>
          <button
            onClick={() => setBoardType('alltime')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              boardType === 'alltime'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            সর্বকালের
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader className="w-10 h-10 animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Podium Display (Top 3) */}
          {podiumOrder.length > 0 && (
            <div className="grid grid-cols-3 items-end gap-2 max-w-lg mx-auto py-6 border-b border-white/5">
              {podiumOrder.map((user) => {
                const isFirst = user.pos === 1;
                const isSecond = user.pos === 2;
                const heightClass = isFirst ? 'h-44' : isSecond ? 'h-36' : 'h-30';
                const cardBorder = isFirst 
                  ? 'border-amber-400/40 shadow-amber-400/5' 
                  : isSecond 
                    ? 'border-slate-400/30 shadow-slate-400/5' 
                    : 'border-amber-750/30 shadow-amber-750/5';
                const badgeColor = isFirst 
                  ? 'bg-amber-400 text-slate-950 ring-amber-400/20' 
                  : isSecond 
                    ? 'bg-slate-300 text-slate-900 ring-slate-300/20' 
                    : 'bg-amber-700 text-white ring-amber-700/20';

                return (
                  <div key={user.userId} className="flex flex-col items-center text-center">
                    {/* User Avatar */}
                    <div className="relative mb-2.5">
                      <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-white font-extrabold text-sm sm:text-base border-2 border-white/10 shadow-lg ${getAvatarClass(user.avatar)}`}>
                        {user.name.substring(0, 2).toUpperCase()}
                      </div>
                      <span className={`absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ring-4 shadow-sm ${badgeColor}`}>
                        {user.pos}
                      </span>
                    </div>

                    {/* Stand Pod */}
                    <div className={`w-full ${heightClass} glass-panel border rounded-2xl flex flex-col justify-between p-3.5 shadow-2xl ${cardBorder}`}>
                      <div className="mt-1">
                        <p className="text-xs sm:text-sm font-black text-white line-clamp-1">{user.name}</p>
                        <p className="text-[10px] text-gray-400 font-semibold">{user.class} ({user.group})</p>
                      </div>
                      
                      <div className="mb-1">
                        <p className="text-base sm:text-lg font-black text-indigo-400">{user.points}</p>
                        <p className="text-[9px] uppercase tracking-wider text-gray-500 font-bold">পয়েন্ট</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* List Display (Ranks 4+) */}
          <div className="glass-panel rounded-3xl overflow-hidden shadow-xl">
            {leaderboard.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-sm">
                এই বিভাগে এখনও কোনো ডেটা নেই।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/2 text-[10px] uppercase font-bold tracking-wider text-gray-400">
                      <th className="py-4.5 px-6">র্যাংক</th>
                      <th className="py-4.5 px-6">শিক্ষার্থী</th>
                      <th className="py-4.5 px-6">শ্রেণী</th>
                      <th className="py-4.5 px-6 text-right">সমাধানকৃত</th>
                      <th className="py-4.5 px-6 text-right">পয়েন্ট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {leaderboard.map((user, idx) => (
                      <tr 
                        key={user.userId || idx} 
                        className={`hover:bg-white/2 transition-colors ${
                          user.userId === leaderboard[0]?.userId ? 'bg-amber-500/5' : ''
                        }`}
                      >
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-black ${
                            idx === 0 
                              ? 'bg-amber-400/10 text-amber-400 border border-amber-400/20' 
                              : idx === 1 
                                ? 'bg-slate-300/10 text-slate-300 border border-slate-300/20' 
                                : idx === 2 
                                  ? 'bg-amber-700/10 text-amber-600 border border-amber-700/20' 
                                  : 'bg-white/5 text-gray-400'
                          }`}>
                            {idx + 1}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-extrabold text-xs shadow-inner ${getAvatarClass(user.avatar)}`}>
                              {user.name.substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-bold text-white leading-tight">{user.name}</p>
                              <p className="text-[10px] text-gray-400 font-semibold">{user.group}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-300 font-semibold">
                          {user.class}
                        </td>
                        <td className="py-4 px-6 text-right text-sm text-gray-300 font-bold">
                          {user.solved} টি
                        </td>
                        <td className="py-4 px-6 text-right text-base font-black text-indigo-400">
                          {user.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaderBoard;
