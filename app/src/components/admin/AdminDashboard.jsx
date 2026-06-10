import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  LayoutDashboard, BookOpen, Users, Play, Settings, Plus, Edit, Trash2, 
  RefreshCw, Check, X, ShieldAlert, Sparkles, UserX, UserCheck, Key, 
  HelpCircle, Percent, Clock, AlertTriangle, ListFilter, Upload, Loader 
} from 'lucide-react';
import BulkQuestionUpload from './BulkQuestionUpload';

const AdminDashboard = () => {
  const { user, getAuthHeaders, API_URL } = useApp();
  const [activeTab, setActiveTab] = useState('overview'); // overview, questions, students, sessions, settings
  const [loading, setLoading] = useState(true);
  
  // Data States
  const [stats, setStats] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [config, setConfig] = useState(null);

  // Filter States
  const [qSubjectFilter, setQSubjectFilter] = useState('');
  const [qDifficultyFilter, setQDifficultyFilter] = useState('');

  // Form Modal States
  const [showQModal, setShowQModal] = useState(false);
  const [editingQ, setEditingQ] = useState(null);
  const [qForm, setQForm] = useState({
    title: '', description: '', subject: 'Physics', chapter: '', topic: '',
    difficulty: 'Medium', timeLimit: 60, options: ['', '', '', ''],
    correctAnswer: '', explanation: '', status: 'published'
  });

  const [showPointsModal, setShowPointsModal] = useState(false);
  const [pointsUser, setPointsUser] = useState(null);
  const [pointsChange, setPointsChange] = useState('');
  const [pointsReason, setPointsReason] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' }); // type: success, error

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    if (activeTab === 'bulk-upload') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      if (activeTab === 'overview') {
        const res = await fetch(`${API_URL}/admin/dashboard/stats`, { headers });
        const data = await res.json();
        if (data.success) setStats(data.stats);
      } else if (activeTab === 'questions') {
        const res = await fetch(`${API_URL}/admin/questions`, { headers });
        const data = await res.json();
        if (data.success) setQuestions(data.questions);
      } else if (activeTab === 'students') {
        const res = await fetch(`${API_URL}/admin/students`, { headers });
        const data = await res.json();
        if (data.success) setStudents(data.students);
      } else if (activeTab === 'sessions') {
        const res = await fetch(`${API_URL}/admin/sessions/active`, { headers });
        const data = await res.json();
        if (data.success) setSessions(data.sessions);
      } else if (activeTab === 'settings') {
        const res = await fetch(`${API_URL}/admin/settings`, { headers });
        const data = await res.json();
        if (data.success) setConfig(data.config);
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
      showBanner('ডেটা লোড করতে ব্যর্থ হয়েছে। সার্ভার চেক করুন।', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showBanner = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  // 📝 Question CRUD Operations
  const handleOpenQModal = (question = null) => {
    if (question) {
      setEditingQ(question);
      setQForm({
        title: question.title,
        description: question.description,
        subject: question.subject,
        chapter: question.chapter,
        topic: question.topic || '',
        difficulty: question.difficulty,
        timeLimit: question.timeLimit,
        options: [...question.options],
        correctAnswer: question.correctAnswer,
        explanation: question.explanation || '',
        status: question.status || 'published'
      });
    } else {
      setEditingQ(null);
      setQForm({
        title: '', description: '', subject: 'Physics', chapter: '', topic: '',
        difficulty: 'Medium', timeLimit: 60, options: ['', '', '', ''],
        correctAnswer: '', explanation: '', status: 'published'
      });
    }
    setShowQModal(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const headers = getAuthHeaders();
      const method = editingQ ? 'PUT' : 'POST';
      const endpoint = editingQ ? `${API_URL}/admin/questions/${editingQ._id}` : `${API_URL}/admin/questions`;
      
      const res = await fetch(endpoint, {
        method,
        headers,
        body: JSON.stringify(qForm)
      });
      const data = await res.json();
      
      if (data.success) {
        showBanner(editingQ ? 'প্রশ্ন সফলভাবে আপডেট করা হয়েছে!' : 'প্রশ্ন সফলভাবে তৈরি করা হয়েছে!');
        setShowQModal(false);
        fetchData();
      } else {
        showBanner(data.message || 'প্রশ্ন সংরক্ষণ ব্যর্থ হয়েছে', 'error');
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteQuestion = async (qId) => {
    if (!window.confirm('আপনি কি নিশ্চিত যে এই প্রশ্নটি মুছে ফেলতে চান?')) return;
    try {
      const res = await fetch(`${API_URL}/admin/questions/${qId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        showBanner('প্রশ্ন মুছে ফেলা হয়েছে');
        fetchData();
      } else {
        showBanner(data.message || 'মুছে ফেলতে ব্যর্থ হয়েছে', 'error');
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    }
  };

  // 👥 Student Moderation Functions
  const handleToggleStudentStatus = async (sId, currentStatus) => {
    try {
      const res = await fetch(`${API_URL}/admin/students/${sId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isActive: !currentStatus })
      });
      const data = await res.json();
      if (data.success) {
        showBanner(`শিক্ষার্থীর অ্যাকাউন্ট সফলভাবে ${!currentStatus ? 'সক্রিয়' : 'স্থগিত'} করা হয়েছে`);
        fetchData();
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    }
  };

  const handleResetPassword = async (sId) => {
    if (!window.confirm('এই শিক্ষার্থীর পাসওয়ার্ড কি রিসেট করে "password123" করতে চান?')) return;
    try {
      const res = await fetch(`${API_URL}/admin/students/${sId}/reset-password`, {
        method: 'PATCH',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        showBanner('পাসওয়ার্ড রিসেট সফল হয়েছে! নতুন পাসওয়ার্ড: password123');
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    }
  };

  const handleOpenPointsModal = (student) => {
    setPointsUser(student);
    setPointsChange('');
    setPointsReason('');
    setShowPointsModal(true);
  };

  const handleAdjustPoints = async (e) => {
    e.preventDefault();
    if (!pointsChange) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/students/${pointsUser._id}/points`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          points: parseInt(pointsChange),
          reason: pointsReason
        })
      });
      const data = await res.json();
      if (data.success) {
        showBanner('পয়েন্ট সফলভাবে পরিবর্তন করা হয়েছে!');
        setShowPointsModal(false);
        fetchData();
      } else {
        showBanner(data.message || 'পয়েন্ট পরিবর্তন ব্যর্থ হয়েছে', 'error');
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // 🎮 Session Force Close
  const handleForceCloseSession = async (sessId) => {
    if (!window.confirm('আপনি কি নিশ্চিত যে এই কুইজ রুমটি জোরপূর্বক বন্ধ করতে চান?')) return;
    try {
      const res = await fetch(`${API_URL}/admin/sessions/${sessId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        showBanner('কুইজ রুমটি ফোর্স ক্লোজ করা হয়েছে');
        fetchData();
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    }
  };

  // ⚙️ Save Configurations
  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/settings`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(config)
      });
      const data = await res.json();
      if (data.success) {
        showBanner('কনফিগারেশন সফলভাবে আপডেট করা হয়েছে!');
      } else {
        showBanner(data.message || 'আপডেট করতে ব্যর্থ হয়েছে', 'error');
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    } finally {
      setActionLoading(false);
    }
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

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Top Welcome Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <span className="text-xs font-bold text-indigo-300 uppercase tracking-widest bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">
              Admin Platform
            </span>
          </div>
          <h1 className="text-3xl font-black text-white">অ্যাডমিন কন্ট্রোল প্যানেল</h1>
          <p className="text-gray-400 text-xs mt-1">লগইন রোল: <span className="text-white font-bold">{user.role}</span> | সিস্টেমের সার্বিক পর্যবেক্ষণ ও পরিচালনা</p>
        </div>
        
        {/* Banner messages */}
        {message.text && (
          <div className={`px-4 py-2.5 rounded-xl border text-xs font-bold animate-float ${
            message.type === 'error' 
              ? 'bg-red-500/10 border-red-500/20 text-red-400' 
              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
          }`}>
            {message.text}
          </div>
        )}
      </div>

      {/* Main Grid: Sidebar + Pane Content */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        
        {/* Sidebar Nav */}
        <div className="space-y-2 md:col-span-1">
          <div className="glass-panel p-4.5 rounded-3xl space-y-1.5 shadow-xl">
            <button
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <LayoutDashboard className="w-4.5 h-4.5" />
              ড্যাশবোর্ড ওভারভিউ
            </button>

            <button
              onClick={() => setActiveTab('questions')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'questions'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <BookOpen className="w-4.5 h-4.5" />
              প্রশ্ন ব্যাংক পরিচালনা
            </button>

            <button
              onClick={() => setActiveTab('students')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Users className="w-4.5 h-4.5" />
              শিক্ষার্থী ব্যবস্থাপনা
            </button>

            <button
              onClick={() => setActiveTab('sessions')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'sessions'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Play className="w-4.5 h-4.5" />
              রিয়েল-টাইম সেশন কন্ট্রোল
            </button>

            {(user.role === 'super_admin' || user.role === 'content_admin') && (
              <button
                onClick={() => setActiveTab('bulk-upload')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'bulk-upload'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Upload className="w-4.5 h-4.5" />
                বাল্ক আপলোড
              </button>
            )}

            {user.role === 'super_admin' && (
              <button
                onClick={() => setActiveTab('settings')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Settings className="w-4.5 h-4.5" />
                সিস্টেম সেটিংস
              </button>
            )}
          </div>
        </div>

        {/* Content Pane */}
        <div className="md:col-span-3">
          
          {loading ? (
            <div className="glass-panel p-20 rounded-3xl flex items-center justify-center shadow-xl">
              <Loader className="w-10 h-10 animate-spin text-indigo-500" />
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && stats && (
                <div className="space-y-6">
                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="glass-panel p-5 rounded-2xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">মোট শিক্ষার্থী</p>
                      <p className="text-3xl font-black text-white mt-1">{stats.students?.total || 0}</p>
                      <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-gray-500 font-semibold">
                        <span className="text-emerald-400">সক্রিয়: {stats.students?.active}</span>
                        <span>|</span>
                        <span className="text-red-400">স্থগিত: {stats.students?.suspended}</span>
                      </div>
                    </div>

                    <div className="glass-panel p-5 rounded-2xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">মোট প্রশ্ন</p>
                      <p className="text-3xl font-black text-white mt-1">{stats.questions?.total || 0}</p>
                      <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-gray-500 font-semibold">
                        <span className="text-emerald-400">পাবলিশড: {stats.questions?.published}</span>
                        <span>|</span>
                        <span className="text-amber-400">রিভিউ: {stats.questions?.review}</span>
                      </div>
                    </div>

                    <div className="glass-panel p-5 rounded-2xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">চলতি সেশন</p>
                      <p className="text-3xl font-black text-white mt-1">{stats.sessions?.active + stats.sessions?.waiting || 0}</p>
                      <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-gray-500 font-semibold">
                        <span className="text-emerald-400">রানিং: {stats.sessions?.active}</span>
                        <span>|</span>
                        <span className="text-amber-400">অপেক্ষা: {stats.sessions?.waiting}</span>
                      </div>
                    </div>

                    <div className="glass-panel p-5 rounded-2xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">সমাপ্ত সেশন</p>
                      <p className="text-3xl font-black text-white mt-1">{stats.sessions?.completed || 0}</p>
                      <p className="text-[10px] text-gray-500 mt-1.5 font-bold">মোট সমাপ্তকৃত প্রতিযোগিতা</p>
                    </div>
                  </div>

                  {/* Lower sections: Difficult Questions & User Activity Logs */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Hardest Questions */}
                    <div className="glass-panel p-5 rounded-3xl shadow-xl">
                      <h3 className="text-sm font-black uppercase tracking-wider text-white mb-4 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        কঠিন প্রশ্নসমূহ (কম সাফল্যের হার)
                      </h3>

                      {stats.difficultQuestions?.length === 0 ? (
                        <p className="text-xs text-gray-400 py-6 text-center">পর্যাপ্ত ডেটা নেই</p>
                      ) : (
                        <div className="space-y-3">
                          {stats.difficultQuestions?.map((q) => (
                            <div key={q.id} className="p-3 rounded-xl bg-white/2 border border-white/5 flex items-center justify-between">
                              <div>
                                <p className="text-xs font-bold text-white line-clamp-1">{q.title}</p>
                                <span className={`inline-block text-[9px] font-bold border rounded px-1.5 py-0.2 mt-1 ${getSubjectColor(q.subject)}`}>
                                  {q.subject}
                                </span>
                              </div>
                              <div className="text-right">
                                <p className="text-xs font-black text-rose-400">{q.successRate}% সঠিক</p>
                                <p className="text-[9px] text-gray-500 mt-0.5">{q.timesUsed} বার ব্যবহার</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Activity logs */}
                    <div className="glass-panel p-5 rounded-3xl shadow-xl">
                      <h3 className="text-sm font-black uppercase tracking-wider text-white mb-4 flex items-center gap-2">
                        <Users className="w-4 h-4 text-indigo-400" />
                        সাম্প্রতিক ইউজার অ্যাক্টিভিটি লগ
                      </h3>

                      {stats.activityLogs?.length === 0 ? (
                        <p className="text-xs text-gray-400 py-6 text-center">কোনো লগ পাওয়া যায়নি</p>
                      ) : (
                        <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                          {stats.activityLogs?.map((log, idx) => (
                            <div key={idx} className="p-2.5 rounded-xl bg-white/1 border border-white/5 text-[11px]">
                              <div className="flex justify-between items-center text-[10px] text-gray-500 mb-0.5">
                                <span className="font-bold text-gray-300">{log.userName} ({log.role})</span>
                                <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                              </div>
                              <p className="font-semibold text-indigo-300">{log.action}</p>
                              {log.details && (
                                <p className="text-[10px] text-gray-400 mt-0.5">
                                  {log.details.reason ? `কারণ: ${log.details.reason} | ` : ''}
                                  {log.details.pointsAdjusted ? `পয়েন্ট: ${log.details.pointsAdjusted} | ` : ''}
                                  বাই: {log.details.updatedBy}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: QUESTIONS CRUD */}
              {activeTab === 'questions' && (
                <div className="space-y-6">
                  {/* Filter & Add Actions */}
                  <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-slate-900/40 p-4 rounded-2xl border border-white/5">
                    <div className="flex flex-wrap gap-2.5 items-center">
                      <ListFilter className="w-4 h-4 text-gray-500" />
                      <select
                        value={qSubjectFilter}
                        onChange={(e) => setQSubjectFilter(e.target.value)}
                        className="glass-input px-3 py-1.5 rounded-xl text-xs bg-slate-900"
                      >
                        <option value="">সকল বিষয়</option>
                        <option value="Physics">Physics</option>
                        <option value="Chemistry">Chemistry</option>
                        <option value="Biology">Biology</option>
                        <option value="Math">Math</option>
                        <option value="ICT">ICT</option>
                      </select>
                      
                      <select
                        value={qDifficultyFilter}
                        onChange={(e) => setQDifficultyFilter(e.target.value)}
                        className="glass-input px-3 py-1.5 rounded-xl text-xs bg-slate-900"
                      >
                        <option value="">সকল স্তর</option>
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleOpenQModal(null)}
                        className="flex items-center gap-1.5 px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        নতুন প্রশ্ন যুক্ত করুন
                      </button>
                    </div>
                  </div>

                  {/* Questions Grid/List */}
                  <div className="glass-panel rounded-3xl overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/5 bg-white/2 text-[10px] uppercase font-bold tracking-wider text-gray-400">
                            <th className="py-4 px-5">বিষয়</th>
                            <th className="py-4 px-5">অধ্যায়/টপিক</th>
                            <th className="py-4 px-5">প্রশ্ন</th>
                            <th className="py-4 px-5 text-right">লেভেল</th>
                            <th className="py-4 px-5 text-center">সময়</th>
                            <th className="py-4 px-5 text-center">স্ট্যাটাস</th>
                            <th className="py-4 px-5 text-right">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {questions
                            .filter(q => !qSubjectFilter || q.subject === qSubjectFilter)
                            .filter(q => !qDifficultyFilter || q.difficulty === qDifficultyFilter)
                            .map((q) => (
                              <tr key={q._id} className="hover:bg-white/2 transition-colors text-xs">
                                <td className="py-3.5 px-5">
                                  <span className={`inline-flex px-2 py-0.5 rounded-lg font-bold border ${getSubjectColor(q.subject)}`}>
                                    {q.subject}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5 text-gray-300 font-medium">
                                  <p className="line-clamp-1">{q.chapter}</p>
                                  <p className="text-[10px] text-gray-500 font-bold">{q.topic}</p>
                                </td>
                                <td className="py-3.5 px-5">
                                  <p className="font-bold text-white line-clamp-1 max-w-[200px]">{q.title}</p>
                                  <p className="text-[10px] text-gray-400 line-clamp-1 max-w-[200px]">{q.description}</p>
                                </td>
                                <td className="py-3.5 px-5 text-right font-bold text-gray-300">
                                  {q.difficulty}
                                </td>
                                <td className="py-3.5 px-5 text-center font-bold text-gray-400">
                                  {q.timeLimit}s
                                </td>
                                <td className="py-3.5 px-5 text-center">
                                  <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-lg ${
                                    q.status === 'published' 
                                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                      : q.status === 'review'
                                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                        : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
                                  }`}>
                                    {q.status}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5 text-right">
                                  <div className="flex gap-1.5 justify-end">
                                    <button
                                      onClick={() => handleOpenQModal(q)}
                                      className="p-1.5 rounded-lg bg-indigo-500/5 hover:bg-indigo-500/20 text-indigo-400 transition-colors cursor-pointer"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </button>
                                    {user.role === 'super_admin' && (
                                      <button
                                        onClick={() => handleDeleteQuestion(q._id)}
                                        className="p-1.5 rounded-lg bg-red-500/5 hover:bg-red-500/20 text-red-400 transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: STUDENT MANAGEMENT */}
              {activeTab === 'students' && (
                <div className="glass-panel rounded-3xl overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/5 bg-white/2 text-[10px] uppercase font-bold tracking-wider text-gray-400">
                          <th className="py-4 px-5">শিক্ষার্থী</th>
                          <th className="py-4 px-5">শ্রেণী</th>
                          <th className="py-4 px-5 text-right">পয়েন্ট</th>
                          <th className="py-4 px-5 text-right">সমাধানকৃত</th>
                          <th className="py-4 px-5 text-center">স্ট্যাটাস</th>
                          <th className="py-4 px-5 text-right">অ্যাকশন</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {students.map((student) => (
                          <tr key={student._id} className="hover:bg-white/2 transition-colors text-xs">
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-3">
                                {student.avatarUrl ? (
                                  <img src={student.avatarUrl} alt={student.name} className="w-8 h-8 rounded-full object-cover border border-white/10" />
                                ) : (
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-extrabold text-[10px] ${getAvatarClass(student.avatar)}`}>
                                    {student.name.substring(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <p className="font-bold text-white leading-tight">{student.name}</p>
                                  <p className="text-[10px] text-gray-500">{student.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-5 font-semibold text-gray-300">
                              {student.class} ({student.group})
                            </td>
                            <td className="py-4 px-5 text-right text-sm font-black text-indigo-400">
                              {student.points}
                            </td>
                            <td className="py-4 px-5 text-right font-bold text-gray-300">
                              {student.totalSolved} টি
                            </td>
                            <td className="py-4 px-5 text-center">
                              <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-lg ${
                                student.isActive 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
                              }`}>
                                {student.isActive ? 'Active' : 'Suspended'}
                              </span>
                            </td>
                            <td className="py-4 px-5 text-right">
                              <div className="flex gap-1.5 justify-end">
                                <button
                                  onClick={() => handleToggleStudentStatus(student._id, student.isActive)}
                                  title={student.isActive ? 'Suspend student' : 'Activate student'}
                                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    student.isActive 
                                      ? 'bg-red-500/5 hover:bg-red-500/20 text-red-400' 
                                      : 'bg-emerald-500/5 hover:bg-emerald-500/20 text-emerald-400'
                                  }`}
                                >
                                  {student.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                                </button>
                                
                                {user.role === 'super_admin' && (
                                  <>
                                    <button
                                      onClick={() => handleOpenPointsModal(student)}
                                      title="Manually adjust points"
                                      className="p-1.5 rounded-lg bg-indigo-500/5 hover:bg-indigo-500/20 text-indigo-400 transition-colors cursor-pointer"
                                    >
                                      <Percent className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleResetPassword(student._id)}
                                      title="Reset student password"
                                      className="p-1.5 rounded-lg bg-slate-500/5 hover:bg-slate-500/20 text-gray-400 transition-colors cursor-pointer"
                                    >
                                      <Key className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: SESSION CONTROL */}
              {activeTab === 'sessions' && (
                <div className="glass-panel rounded-3xl overflow-hidden shadow-xl">
                  {sessions.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 text-sm">
                      বর্তমানে কোনো সক্রিয় বা অপেক্ষারত ম্যাচ সেশন নেই।
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/5 bg-white/2 text-[10px] uppercase font-bold tracking-wider text-gray-400">
                            <th className="py-4 px-5">প্রশ্ন শিরোনাম</th>
                            <th className="py-4 px-5">বিষয়</th>
                            <th className="py-4 px-5">খেলোয়াড়</th>
                            <th className="py-4 px-5 text-center">স্ট্যাটাস</th>
                            <th className="py-4 px-5 text-right">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {sessions.map((sess) => (
                            <tr key={sess._id} className="hover:bg-white/2 transition-colors text-xs">
                              <td className="py-4 px-5">
                                <p className="font-bold text-white line-clamp-1">{sess.questionId?.title || 'Unknown Question'}</p>
                                <p className="text-[10px] text-gray-500">ID: {sess._id}</p>
                              </td>
                              <td className="py-4 px-5">
                                <span className={`inline-flex px-2 py-0.5 rounded-lg font-bold border ${getSubjectColor(sess.questionId?.subject)}`}>
                                  {sess.questionId?.subject || 'N/A'}
                                </span>
                              </td>
                              <td className="py-4 px-5 font-semibold text-gray-300">
                                {sess.students.length} / {sess.maxStudents} জন যুক্ত
                              </td>
                              <td className="py-4 px-5 text-center">
                                <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-lg ${
                                  sess.status === 'active' 
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                }`}>
                                  {sess.status}
                                </span>
                              </td>
                              <td className="py-4 px-5 text-right">
                                <button
                                  onClick={() => handleForceCloseSession(sess._id)}
                                  className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-bold transition-colors cursor-pointer text-[10px]"
                                >
                                  ফোর্স ক্লোজ
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: SYSTEM SETTINGS */}
              {activeTab === 'settings' && config && (
                <form onSubmit={handleSaveConfig} className="glass-panel p-6 sm:p-8 rounded-3xl space-y-6 shadow-xl">
                  {/* Points setup */}
                  <div className="border-b border-white/5 pb-5">
                    <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Percent className="w-4 h-4 text-indigo-400" />
                      কুইজ পয়েন্ট সেটিংস (Points System)
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">প্রথম স্থান (1st Place)</label>
                        <input
                          type="number"
                          value={config.pointsSystem.firstPlace}
                          onChange={(e) => setConfig({
                            ...config,
                            pointsSystem: { ...config.pointsSystem, firstPlace: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">দ্বিতীয় স্থান (2nd Place)</label>
                        <input
                          type="number"
                          value={config.pointsSystem.secondPlace}
                          onChange={(e) => setConfig({
                            ...config,
                            pointsSystem: { ...config.pointsSystem, secondPlace: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">তৃতীয় স্থান (3rd Place)</label>
                        <input
                          type="number"
                          value={config.pointsSystem.thirdPlace}
                          onChange={(e) => setConfig({
                            ...config,
                            pointsSystem: { ...config.pointsSystem, thirdPlace: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">অন্যান্য সঠিক সমাধানকারী</label>
                        <input
                          type="number"
                          value={config.pointsSystem.participationCorrect}
                          onChange={(e) => setConfig({
                            ...config,
                            pointsSystem: { ...config.pointsSystem, participationCorrect: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">অংশগ্রহণ/ভুল উত্তর</label>
                        <input
                          type="number"
                          value={config.pointsSystem.participationIncorrect}
                          onChange={(e) => setConfig({
                            ...config,
                            pointsSystem: { ...config.pointsSystem, participationIncorrect: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">গতি বোনাস (Speed Bonus)</label>
                        <input
                          type="number"
                          value={config.pointsSystem.speedBonus}
                          onChange={(e) => setConfig({
                            ...config,
                            pointsSystem: { ...config.pointsSystem, speedBonus: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Defaults configs */}
                  <div className="border-b border-white/5 pb-5">
                    <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-indigo-400" />
                      ডিফল্ট সেশন সেটিংস
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">সর্বোচ্চ প্রতিযোগী সংখ্যা (Max slots)</label>
                        <input
                          type="number"
                          value={config.sessionDefaults.maxStudents}
                          onChange={(e) => setConfig({
                            ...config,
                            sessionDefaults: { ...config.sessionDefaults, maxStudents: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">ডিফল্ট সময়সীমা (Default limit in sec)</label>
                        <input
                          type="number"
                          value={config.sessionDefaults.defaultTimeLimit}
                          onChange={(e) => setConfig({
                            ...config,
                            sessionDefaults: { ...config.sessionDefaults, defaultTimeLimit: parseInt(e.target.value) }
                          })}
                          className="w-full px-4 py-2 rounded-xl glass-input text-xs font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Features controls */}
                  <div>
                    <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-indigo-400" />
                      সিস্টেম টগলস
                    </h3>
                    <div className="flex gap-6">
                      <label className="flex items-center gap-2.5 text-xs font-semibold text-gray-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.features.registrationOpen}
                          onChange={(e) => setConfig({
                            ...config,
                            features: { ...config.features, registrationOpen: e.target.checked }
                          })}
                          className="w-4 h-4 rounded border-white/10 text-indigo-600 focus:ring-0 focus:ring-offset-0 bg-transparent"
                        />
                        নিবন্ধন উন্মুক্ত রাখুন (Registration Open)
                      </label>

                      <label className="flex items-center gap-2.5 text-xs font-semibold text-gray-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.features.maintenanceMode}
                          onChange={(e) => setConfig({
                            ...config,
                            features: { ...config.features, maintenanceMode: e.target.checked }
                          })}
                          className="w-4 h-4 rounded border-white/10 text-indigo-600 focus:ring-0 focus:ring-offset-0 bg-transparent"
                        />
                        মেনটেইন্যান্স মোড চালু (Maintenance Mode)
                      </label>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? <Loader className="w-4.5 h-4.5 animate-spin" /> : <Check className="w-4.5 h-4.5" />}
                    কনফিগারেশন সেভ করুন
                  </button>
                </form>
              )}

              {activeTab === 'bulk-upload' && (
                <BulkQuestionUpload showBanner={showBanner} />
              )}

            </div>
          )}

        </div>

      </div>

      {/* MODAL 1: ADD / EDIT QUESTION */}
      {showQModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl glass-panel-heavy rounded-3xl p-6 sm:p-8 shadow-2xl relative border border-white/10 max-h-[90vh] overflow-y-auto animate-float">
            <button
              onClick={() => setShowQModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/5 hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-black text-white mb-6 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-400" />
              {editingQ ? 'প্রশ্ন সম্পাদন করুন' : 'নতুন প্রশ্ন যুক্ত করুন'}
            </h3>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">প্রশ্ন শিরোনাম</label>
                  <input
                    type="text"
                    required
                    value={qForm.title}
                    onChange={(e) => setQForm({ ...qForm, title: e.target.value })}
                    placeholder="যেমন: বলবিদ্যা (Physics)"
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">বিষয় (Subject)</label>
                  <select
                    value={qForm.subject}
                    onChange={(e) => setQForm({ ...qForm, subject: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs bg-slate-900 border border-white/10"
                  >
                    <option value="Physics">Physics (পদার্থবিজ্ঞান)</option>
                    <option value="Chemistry">Chemistry (রসায়ন)</option>
                    <option value="Biology">Biology (জীববিজ্ঞান)</option>
                    <option value="Math">Math (উচ্চতর গণিত)</option>
                    <option value="ICT">ICT (আইসিটি)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">অধ্যায় (Chapter)</label>
                  <input
                    type="text"
                    required
                    value={qForm.chapter}
                    onChange={(e) => setQForm({ ...qForm, chapter: e.target.value })}
                    placeholder="যেমন: গতিবিদ্যা"
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">টপিক (Topic)</label>
                  <input
                    type="text"
                    value={qForm.topic}
                    onChange={(e) => setQForm({ ...qForm, topic: e.target.value })}
                    placeholder="যেমন: প্রাসের গতি"
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">কাঠিন্য (Difficulty)</label>
                  <select
                    value={qForm.difficulty}
                    onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs bg-slate-900 border border-white/10"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">সময়সীমা (সেকেন্ড)</label>
                  <input
                    type="number"
                    required
                    value={qForm.timeLimit}
                    onChange={(e) => setQForm({ ...qForm, timeLimit: parseInt(e.target.value) })}
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">প্রশ্ন বিবরণ (Question Description)</label>
                <textarea
                  required
                  rows="3"
                  value={qForm.description}
                  onChange={(e) => setQForm({ ...qForm, description: e.target.value })}
                  placeholder="প্রশ্নের বিস্তারিত বিবরণ বা গাণিতিক সমস্যাটি এখানে লিখুন..."
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                />
              </div>

              {/* MCQ Options */}
              <div className="space-y-2.5">
                <label className="block text-[10px] font-bold text-gray-400 uppercase">এমসিকিউ অপশনসমূহ (Options)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {qForm.options.map((opt, idx) => (
                    <div key={idx} className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500 uppercase">
                        {(idx + 1)}.
                      </span>
                      <input
                        type="text"
                        required
                        value={opt}
                        onChange={(e) => {
                          const updatedOpts = [...qForm.options];
                          updatedOpts[idx] = e.target.value;
                          setQForm({ ...qForm, options: updatedOpts });
                        }}
                        placeholder={`অপশন ${idx + 1}`}
                        className="w-full pl-9 pr-4 py-2 rounded-xl glass-input text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">সঠিক উত্তর (Correct Answer Value)</label>
                  <input
                    type="text"
                    required
                    value={qForm.correctAnswer}
                    onChange={(e) => setQForm({ ...qForm, correctAnswer: e.target.value })}
                    placeholder="সঠিক অপশনের হুবহু লেখাটি লিখুন"
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs border-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">প্রশ্ন স্ট্যাটাস (Question Status)</label>
                  <select
                    value={qForm.status}
                    onChange={(e) => setQForm({ ...qForm, status: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl glass-input text-xs bg-slate-900 border border-white/10"
                  >
                    <option value="published">Published (সরাসরি সেশনে দৃশ্যমান)</option>
                    <option value="review">Review (রিভিউ মোড)</option>
                    <option value="draft">Draft (খসড়া)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">ব্যাখ্যা ও সমাধান (Explanation)</label>
                <textarea
                  rows="2"
                  value={qForm.explanation}
                  onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                  placeholder="সঠিক উত্তরের ব্যাখ্যা বা গাণিতিক সমাধানের বিবরণ..."
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowQModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex items-center gap-1.5 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADJUST POINTS */}
      {showPointsModal && pointsUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md glass-panel-heavy rounded-3xl p-6 sm:p-8 shadow-2xl relative border border-white/10 animate-float">
            <button
              onClick={() => setShowPointsModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/5 hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-black text-white mb-2">পয়েন্ট সমন্বয় করুন</h3>
            <p className="text-xs text-gray-400 mb-6">শিক্ষার্থী: <span className="text-white font-bold">{pointsUser.name}</span> (বর্তমান: {pointsUser.points} pts)</p>

            <form onSubmit={handleAdjustPoints} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">পয়েন্ট পরিবর্তন (পজিটিভ বা নেগেটিভ সংখ্যা)</label>
                <input
                  type="number"
                  required
                  value={pointsChange}
                  onChange={(e) => setPointsChange(e.target.value)}
                  placeholder="যেমন: 50 অথবা -30"
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">সমন্বয়ের কারণ (Reason)</label>
                <input
                  type="text"
                  required
                  value={pointsReason}
                  onChange={(e) => setPointsReason(e.target.value)}
                  placeholder="যেমন: টুর্নামেন্ট বোনাস / পেনাল্টি"
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-xs"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowPointsModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex items-center gap-1.5 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  নিশ্চিত করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
