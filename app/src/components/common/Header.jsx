import React from 'react';
import { useApp } from '../../context/AppContext';
import { GraduationCap, Trophy, User as UserIcon, LogOut, LayoutDashboard, ShieldAlert } from 'lucide-react';

const Header = () => {
  const { user, handleLogout, currentView, setCurrentView } = useApp();

  if (!user) return null;

  // Avatar gradient selector helper
  const getAvatarClass = (avatarName) => {
    const num = avatarName?.replace('avatar', '') || '1';
    return `avatar-gradient-${num}`;
  };

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-white/5 px-6 py-4 shadow-xl">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* Brand Logo */}
        <div 
          onClick={() => setCurrentView('dashboard')} 
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="p-2 bg-gradient-to-tr from-indigo-500 to-violet-500 rounded-xl shadow-md group-hover:scale-105 transition-all">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <span className="text-2xl font-black bg-gradient-to-r from-indigo-200 via-violet-100 to-white bg-clip-text text-transparent tracking-tight">
            ExamHub
          </span>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1.5 bg-slate-900/50 p-1.5 rounded-xl border border-white/5">
          <button
            onClick={() => setCurrentView('dashboard')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              currentView === 'dashboard'
                ? 'bg-indigo-500 text-white shadow-md'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <LayoutDashboard className="w-4.5 h-4.5" />
            ড্যাশবোর্ড
          </button>
          
          <button
            onClick={() => setCurrentView('leaderboard')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              currentView === 'leaderboard'
                ? 'bg-indigo-500 text-white shadow-md'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className="w-4.5 h-4.5" />
            লিডারবোর্ড
          </button>
          
          <button
            onClick={() => setCurrentView('profile')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              currentView === 'profile'
                ? 'bg-indigo-500 text-white shadow-md'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <UserIcon className="w-4.5 h-4.5" />
            প্রোফাইল
          </button>

          {user.role !== 'student' && (
            <button
              onClick={() => setCurrentView('admin')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                currentView === 'admin'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <ShieldAlert className="w-4.5 h-4.5" />
              অ্যাডমিন
            </button>
          )}
        </nav>

        {/* User Card & Log out */}
        <div className="flex items-center gap-4">
          <div 
            onClick={() => setCurrentView('profile')}
            className="flex items-center gap-3 bg-white/5 hover:bg-white/10 border border-white/5 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
          >
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-8 h-8 rounded-full object-cover border border-white/10" />
            ) : (
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-extrabold text-xs shadow-inner shadow-black/30 ${getAvatarClass(user.avatar)}`}>
                {user.name.substring(0, 2).toUpperCase()}
              </div>
            )}
            
            <div className="hidden sm:block text-left">
              <p className="text-xs font-bold text-white line-clamp-1 max-w-[100px]">{user.name}</p>
              <div className="flex items-center gap-1">
                <Trophy className="w-3 h-3 text-amber-400" />
                <span className="text-[10px] font-black text-amber-400">{user.points} pts</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Log Out"
            className="p-2.5 rounded-xl border border-white/5 bg-red-500/5 hover:bg-red-500/15 text-red-400 hover:text-red-300 transition-all cursor-pointer"
          >
            <LogOut className="w-4.5 h-4.5" />
          </button>
        </div>

      </div>

      {/* Mobile nav indicator bar */}
      <div className="md:hidden flex items-center justify-around mt-4 pt-3 border-t border-white/5 text-xs">
        <button
          onClick={() => setCurrentView('dashboard')}
          className={`flex flex-col items-center gap-1 font-semibold ${
            currentView === 'dashboard' ? 'text-indigo-400' : 'text-gray-400'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          ড্যাশবোর্ড
        </button>
        <button
          onClick={() => setCurrentView('leaderboard')}
          className={`flex flex-col items-center gap-1 font-semibold ${
            currentView === 'leaderboard' ? 'text-indigo-400' : 'text-gray-400'
          }`}
        >
          <Trophy className="w-5 h-5" />
          লিডারবোর্ড
        </button>
        <button
          onClick={() => setCurrentView('profile')}
          className={`flex flex-col items-center gap-1 font-semibold ${
            currentView === 'profile' ? 'text-indigo-400' : 'text-gray-400'
          }`}
        >
          <UserIcon className="w-5 h-5" />
          প্রোফাইল
        </button>
        {user.role !== 'student' && (
          <button
            onClick={() => setCurrentView('admin')}
            className={`flex flex-col items-center gap-1 font-semibold ${
              currentView === 'admin' ? 'text-indigo-400' : 'text-gray-400'
            }`}
          >
            <ShieldAlert className="w-5 h-5" />
            অ্যাডমিন
          </button>
        )}
      </div>
    </header>
  );
};

export default Header;
