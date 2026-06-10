import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Header from './components/common/Header';
import Login from './components/auth/Login';
import Dashboard from './components/student/Dashboard';
import QuestionRoom from './components/student/QuestionRoom';
import LeaderBoard from './components/common/LeaderBoard';
import Profile from './components/student/Profile';
import AdminDashboard from './components/admin/AdminDashboard';
import { Loader } from 'lucide-react';

const AppContent = () => {
  const { user, loading, currentView } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="text-center space-y-4">
          <Loader className="w-10 h-10 animate-spin text-indigo-500 mx-auto" />
          <p className="text-gray-400 text-sm font-semibold tracking-wide">ExamHub লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Render view conditionally based on currentView
  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard />;
      case 'room':
        return <QuestionRoom />;
      case 'leaderboard':
        return <LeaderBoard />;
      case 'profile':
        return <Profile />;
      case 'admin':
        // Only non-student roles can reach AdminDashboard
        if (user.role === 'student') return <Dashboard />;
        return <AdminDashboard />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-gray-100 flex flex-col">
      {/* Navigation Header */}
      <Header />

      {/* Main Pages */}
      <main className="flex-1 py-8 relative">
        {/* Subtle decorative background shapes */}
        <div className="absolute top-[30%] left-[5%] w-[40%] h-[40%] rounded-full bg-violet-600/3 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[20%] right-[5%] w-[40%] h-[40%] rounded-full bg-indigo-500/3 blur-[120px] pointer-events-none" />
        
        <div className="relative z-10">
          {renderView()}
        </div>
      </main>

      {/* Simple clean footer */}
      <footer className="py-6 border-t border-white/5 bg-slate-950 text-center text-xs text-gray-500 font-semibold tracking-wide">
        &copy; {new Date().getFullYear()} ExamHub. সর্বস্বত্ব সংরক্ষিত।
      </footer>
    </div>
  );
};

const App = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;