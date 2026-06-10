import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { LogIn, UserPlus, Mail, Lock, User, GraduationCap, AlertCircle, Loader } from 'lucide-react';

const Login = () => {
  const { handleLogin, handleRegister, error, setError } = useApp();
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userClass, setUserClass] = useState('11th');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password || (isRegister && !name)) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);
    setError(null);

    let success = false;
    if (isRegister) {
      success = await handleRegister(name, email, password, userClass);
    } else {
      success = await handleLogin(email, password);
    }
    setLoading(false);
  };

  const toggleMode = () => {
    setIsRegister(!isRegister);
    setError(null);
    setName('');
    setEmail('');
    setPassword('');
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-slate-950 px-4 py-12 overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[60%] rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[60%] rounded-full bg-violet-600/10 blur-[120px] pointer-events-none" />

      {/* Main card */}
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3.5 bg-gradient-to-tr from-indigo-500 to-violet-500 rounded-2xl shadow-lg shadow-indigo-500/20 mb-3 animate-float">
            <GraduationCap className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-200 via-violet-200 to-pink-200 bg-clip-text text-transparent">
            ExamHub
          </h1>
          <p className="text-gray-400 mt-2 text-sm tracking-wide">
            {isRegister 
              ? 'বিজ্ঞান শিক্ষার্থীদের রিয়েল-টাইম কুইজ প্রতিযোগিতা' 
              : 'পরীক্ষা দাও, র্যাংক করো, পয়েন্ট অর্জন করো!'}
          </p>
        </div>

        <div className="glass-panel p-8 rounded-3xl shadow-2xl relative overflow-hidden">
          {/* Subtle accent border */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-pink-500" />
          
          <h2 className="text-2xl font-bold text-white mb-6">
            {isRegister ? 'নতুন অ্যাকাউন্ট তৈরি করুন' : 'লগইন করুন'}
          </h2>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3 text-red-400 text-sm animate-shake">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                  পূর্ণ নাম
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="আপনার নাম লিখুন"
                    className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@science.com"
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-sm"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                  শ্রেণী (Class)
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setUserClass('11th')}
                    className={`py-3 rounded-xl border text-sm font-semibold transition-all ${
                      userClass === '11th'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300 shadow-sm'
                        : 'border-white/10 hover:border-white/20 text-gray-400'
                    }`}
                  >
                    একাদশ শ্রেণী (Class 11)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserClass('12th')}
                    className={`py-3 rounded-xl border text-sm font-semibold transition-all ${
                      userClass === '12th'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300 shadow-sm'
                        : 'border-white/10 hover:border-white/20 text-gray-400'
                    }`}
                  >
                    দ্বাদশ শ্রেণী (Class 12)
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-semibold text-sm shadow-lg shadow-indigo-500/25 hover:shadow-indigo-600/35 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <Loader className="w-5 h-5 animate-spin" />
              ) : isRegister ? (
                <>
                  <UserPlus className="w-5 h-5" />
                  নিবন্ধন করুন
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  প্রবেশ করুন
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center border-t border-white/5 pt-5">
            <button
              onClick={toggleMode}
              className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors font-medium cursor-pointer"
            >
              {isRegister
                ? 'ইতিমধ্যে একটি অ্যাকাউন্ট আছে? লগইন করুন'
                : 'নতুন অ্যাকাউন্ট তৈরি করতে চান? সাইন আপ করুন'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
