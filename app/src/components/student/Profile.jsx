import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { User, Award, CheckCircle, BarChart3, Clock, Check, Loader, Sparkles } from 'lucide-react';

const Profile = () => {
  const { user, updateProfile, getAuthHeaders, API_URL } = useApp();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [userClass, setUserClass] = useState('11th');
  const [avatar, setAvatar] = useState('avatar1');
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState('');

  const avatarsList = ['avatar1', 'avatar2', 'avatar3', 'avatar4', 'avatar5', 'avatar6', 'avatar7', 'avatar8'];

  useEffect(() => {
    if (user) {
      setName(user.name);
      setUserClass(user.class);
      setAvatar(user.avatar || 'avatar1');
      fetchProfileStats();
    }
  }, [user]);

  const fetchProfileStats = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/users/stats`, {
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        setProfileData(data);
      }
    } catch (err) {
      console.error('Error loading profile stats:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setUpdating(true);
    setMessage('');
    
    const success = await updateProfile({
      name,
      class: userClass,
      avatar
    });

    setUpdating(false);
    if (success) {
      setMessage('প্রোফাইল সফলভাবে আপডেট করা হয়েছে!');
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const getAvatarClass = (avatarName) => {
    const num = avatarName?.replace('avatar', '') || '1';
    return `avatar-gradient-${num}`;
  };

  const getSubjectColor = (subject) => {
    switch (subject) {
      case 'Physics': return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
      case 'Chemistry': return 'bg-violet-500/10 text-violet-400 border-violet-500/20';
      case 'Biology': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'Math': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'ICT': return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      default: return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
    }
  };

  if (loading && !profileData) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader className="w-10 h-10 animate-spin text-indigo-500" />
      </div>
    );
  }

  const { stats, history } = profileData || { stats: {}, history: [] };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* Upper Grid: Edit profile and Stats Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Edit Profile */}
        <div className="glass-panel p-6 rounded-3xl relative overflow-hidden h-fit">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-indigo-500 to-violet-500" />
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <User className="w-5 h-5 text-indigo-400" />
            প্রোফাইল সম্পাদন
          </h2>

          <form onSubmit={handleUpdateProfile} className="space-y-5">
            {/* Avatar Selector */}
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2.5">
                অবতার নির্বাচন করুন
              </label>
              
              <div className="flex justify-center mb-4">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center text-white font-black text-2xl border border-white/10 shadow-lg ${getAvatarClass(avatar)}`}>
                  {name.substring(0, 2).toUpperCase()}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {avatarsList.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvatar(av)}
                    className={`w-10 h-10 rounded-full cursor-pointer transition-all border-2 ${
                      avatar === av 
                        ? 'border-indigo-400 scale-110 shadow-lg ring-2 ring-indigo-400/20' 
                        : 'border-white/5 hover:border-white/20'
                    } ${getAvatarClass(av)}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                নাম
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                শ্রেণী
              </label>
              <select
                value={userClass}
                onChange={(e) => setUserClass(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl glass-input text-sm bg-slate-900 border border-white/10"
              >
                <option value="11th">একাদশ শ্রেণী (Class 11)</option>
                <option value="12th">দ্বাদশ শ্রেণী (Class 12)</option>
              </select>
            </div>

            {message && (
              <p className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-lg text-center">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={updating}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {updating ? <Loader className="w-4.5 h-4.5 animate-spin" /> : <Check className="w-4.5 h-4.5" />}
              আপডেট করুন
            </button>
          </form>
        </div>

        {/* Right Col: Stats Cards */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            
            {/* Stat 1 */}
            <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between h-32">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">মোট পয়েন্ট</span>
                <Sparkles className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <p className="text-3xl font-black text-white">{stats.points || 0}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">অর্জিত পয়েন্ট</p>
              </div>
            </div>

            {/* Stat 2 */}
            <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between h-32">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">সঠিক সমাধান</span>
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-3xl font-black text-white">{stats.totalSolved || 0}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">মোট সমাধানকৃত প্রশ্ন</p>
              </div>
            </div>

            {/* Stat 3 */}
            <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between h-32 col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">নির্ভুলতার হার</span>
                <BarChart3 className="w-4 h-4 text-indigo-400" />
              </div>
              <div>
                <p className="text-3xl font-black text-white">{stats.accuracy || 0}%</p>
                <p className="text-[10px] text-gray-500 mt-0.5">সঠিক উত্তরের অনুপাত</p>
              </div>
            </div>

          </div>

          {/* Podiums Achievements */}
          <div className="glass-panel p-6 rounded-3xl">
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-4">র্যাংক অর্জনের রেকর্ড</h3>
            <div className="grid grid-cols-3 gap-4">
              
              <div className="bg-amber-400/5 border border-amber-400/20 p-4.5 rounded-2xl text-center">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-400 text-slate-950 font-black text-sm mb-2 shadow-lg shadow-amber-400/10">1st</span>
                <p className="text-xl font-black text-white">{stats.ranks?.first || 0} বার</p>
                <p className="text-[10px] text-gray-400 mt-0.5">প্রথম স্থান</p>
              </div>

              <div className="bg-slate-300/5 border border-slate-300/20 p-4.5 rounded-2xl text-center">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-300 text-slate-900 font-black text-sm mb-2 shadow-lg shadow-slate-300/10">2nd</span>
                <p className="text-xl font-black text-white">{stats.ranks?.second || 0} বার</p>
                <p className="text-[10px] text-gray-400 mt-0.5">দ্বিতীয় স্থান</p>
              </div>

              <div className="bg-amber-700/5 border border-amber-700/20 p-4.5 rounded-2xl text-center">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-700 text-white font-black text-sm mb-2 shadow-lg shadow-amber-700/10">3rd</span>
                <p className="text-xl font-black text-white">{stats.ranks?.third || 0} বার</p>
                <p className="text-[10px] text-gray-400 mt-0.5">তৃতীয় স্থান</p>
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* Lower Row: Recent Solve History */}
      <div className="glass-panel rounded-3xl overflow-hidden shadow-xl">
        <div className="px-6 py-4.5 border-b border-white/5 flex items-center justify-between bg-white/2">
          <h3 className="text-base font-extrabold text-white">সাম্প্রতিক কুইজ ইতিহাস</h3>
          <span className="text-xs font-bold text-gray-400">সর্বশেষ {history.length} টি ম্যাচ</span>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            আপনি এখনও কোনো প্রতিযোগিতায় অংশগ্রহণ করেননি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 bg-white/1 text-[10px] uppercase font-bold tracking-wider text-gray-400">
                  <th className="py-4 px-6">বিষয়</th>
                  <th className="py-4 px-6">প্রশ্ন</th>
                  <th className="py-4 px-6">ফলাফল</th>
                  <th className="py-4 px-6 text-right">সময়</th>
                  <th className="py-4 px-6 text-right">র্যাংক</th>
                  <th className="py-4 px-6 text-right">অর্জিত পয়েন্ট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {history.map((h, idx) => (
                  <tr key={h.sessionId || idx} className="hover:bg-white/2 transition-colors">
                    <td className="py-4.5 px-6">
                      <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold border ${getSubjectColor(h.subject)}`}>
                        {h.subject}
                      </span>
                    </td>
                    <td className="py-4.5 px-6 font-bold text-white text-sm">
                      {h.questionTitle}
                    </td>
                    <td className="py-4.5 px-6">
                      <span className={`inline-flex items-center gap-1 text-xs font-bold ${
                        h.isCorrect ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {h.isCorrect ? 'সঠিক' : 'ভুল'}
                      </span>
                    </td>
                    <td className="py-4.5 px-6 text-right text-xs font-semibold text-gray-300">
                      {h.timeTaken}s
                    </td>
                    <td className="py-4.5 px-6 text-right">
                      {h.rank ? (
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black leading-none ${
                          h.rank === 1 
                            ? 'bg-amber-400 text-slate-950 shadow-sm' 
                            : h.rank === 2 
                              ? 'bg-slate-300 text-slate-900 shadow-sm' 
                              : 'bg-amber-700 text-white shadow-sm'
                        }`}>
                          {h.rank}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500 font-semibold">-</span>
                      )}
                    </td>
                    <td className="py-4.5 px-6 text-right text-base font-black text-indigo-400">
                      +{h.pointsAwarded}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};

export default Profile;
