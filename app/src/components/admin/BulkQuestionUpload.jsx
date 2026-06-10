import React, { useState, useRef } from 'react';
import { Upload, AlertTriangle, CheckCircle, Download, Loader, Check, X, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const BulkQuestionUpload = ({ showBanner }) => {
  const { getAuthHeaders, API_URL } = useApp();
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Results
  const [result, setResult] = useState(null);
  const [selectedQuestions, setSelectedQuestions] = useState({});
  const [saveStatus, setSaveStatus] = useState('draft'); // draft | published
  
  // Default override values
  const [defaults, setDefaults] = useState({
    overrideSubject: '',
    overrideClass: '',
    overrideDifficulty: ''
  });

  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      const validExtensions = ['.json', '.csv', '.xlsx', '.xls'];
      const isValid = validExtensions.some(ext => droppedFile.name.toLowerCase().endsWith(ext));
      
      if (isValid) {
        setFile(droppedFile);
        processFile(droppedFile);
      } else {
        showBanner('শুধুমাত্র .json, .csv, .xlsx, বা .xls ফাইল সমর্থিত!', 'error');
      }
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      processFile(selectedFile);
    }
  };

  const processFile = async (targetFile) => {
    setUploading(true);
    setResult(null);
    setSelectedQuestions({});

    const formData = new FormData();
    formData.append('file', targetFile);

    const isExcel = targetFile.name.toLowerCase().endsWith('.xlsx') || targetFile.name.toLowerCase().endsWith('.xls');
    const endpoint = isExcel ? `${API_URL}/admin/questions/parse-excel` : `${API_URL}/admin/questions/bulk-upload`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': getAuthHeaders().Authorization
        },
        body: formData
      });

      const data = await res.json();
      if (data.success) {
        setResult(data);
        // Select all valid questions by default
        const initialSelected = {};
        data.preview.forEach((_, idx) => {
          initialSelected[idx] = true;
        });
        setSelectedQuestions(initialSelected);
        showBanner('ফাইল যাচাইকরণ সম্পন্ন হয়েছে।');
      } else {
        showBanner(data.message || 'ফাইল আপলোড ও যাচাইকরণ ব্যর্থ হয়েছে', 'error');
      }
    } catch (err) {
      console.error(err);
      showBanner('সার্ভার ত্রুটি', 'error');
    } finally {
      setUploading(false);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current.click();
  };

  const handleToggleSelectAll = (e) => {
    if (!result) return;
    const checked = e.target.checked;
    const updated = {};
    result.preview.forEach((_, idx) => {
      updated[idx] = checked;
    });
    setSelectedQuestions(updated);
  };

  const handleToggleSelectQuestion = (idx) => {
    setSelectedQuestions(prev => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  const handleSaveQuestions = async () => {
    const questionsToSave = [];
    result.preview.forEach((q, idx) => {
      if (selectedQuestions[idx]) {
        // Apply default overrides if specified
        const finalQ = { ...q };
        if (defaults.overrideSubject) finalQ.subject = defaults.overrideSubject;
        if (defaults.overrideClass) finalQ.class = defaults.overrideClass;
        if (defaults.overrideDifficulty) finalQ.difficulty = defaults.overrideDifficulty;
        questionsToSave.push(finalQ);
      }
    });

    if (questionsToSave.length === 0) {
      showBanner('অনুগ্রহ করে অন্তত ১টি প্রশ্ন নির্বাচন করুন।', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/admin/questions/bulk-save`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          questions: questionsToSave,
          status: saveStatus
        })
      });

      const data = await res.json();
      if (data.success) {
        showBanner(data.message);
        // Clear state
        setFile(null);
        setResult(null);
        setSelectedQuestions({});
      } else {
        showBanner(data.message || 'সংরক্ষণ ব্যর্থ হয়েছে', 'error');
      }
    } catch (err) {
      showBanner('সার্ভার ত্রুটি', 'error');
    } finally {
      setSaving(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/questions/template`, {
        headers: getAuthHeaders()
      });
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'question_import_template.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      showBanner('JSON টেমপ্লেট ডাউনলোড ব্যর্থ হয়েছে', 'error');
    }
  };

  const downloadExcelTemplate = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/questions/excel-template`, {
        headers: getAuthHeaders()
      });
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'question_excel_template.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      showBanner('Excel টেমপ্লেট ডাউনলোড ব্যর্থ হয়েছে', 'error');
    }
  };

  const totalSelectedCount = Object.values(selectedQuestions).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Upload Box / Action Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Drag & Drop Area */}
        <div className="lg:col-span-2">
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`glass-panel p-8 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center text-center transition-all min-h-60 relative ${
              dragActive ? 'border-indigo-500 bg-indigo-500/5' : 'border-white/10 hover:border-white/20'
            }`}
          >
            <input 
              ref={fileInputRef}
              type="file"
              onChange={handleFileInput}
              accept=".json,.csv,.xlsx,.xls"
              className="hidden" 
            />

            {uploading ? (
              <div className="flex flex-col items-center gap-3">
                <Loader className="w-10 h-10 text-indigo-400 animate-spin" />
                <p className="text-sm font-bold text-white">ফাইলটি স্ক্যান ও ভ্যালিডেট করা হচ্ছে...</p>
              </div>
            ) : file ? (
              <div className="flex flex-col items-center gap-2">
                <FileText className="w-12 h-12 text-indigo-400" />
                <p className="text-sm font-bold text-white">{file.name}</p>
                <p className="text-xs text-gray-400">সাইজ: {(file.size / 1024).toFixed(2)} KB</p>
                <div className="flex gap-2 mt-4">
                  <button 
                    onClick={triggerFileSelect}
                    className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    অন্য ফাইল নির্বাচন করুন
                  </button>
                  <button 
                    onClick={() => { setFile(null); setResult(null); }}
                    className="px-3.5 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    বাতিল
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <Upload className="w-12 h-12 text-indigo-400 mb-3" />
                <h3 className="text-base font-bold text-white mb-1">এখানে JSON, CSV অথবা Excel ড্রপ করুন</h3>
                <p className="text-xs text-gray-400 mb-4">অথবা ব্রাউজ করতে নিচে ক্লিক করুন (সর্বোচ্চ ২ মেগাবাইট)</p>
                <button 
                  onClick={triggerFileSelect}
                  className="px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-all shadow-md cursor-pointer"
                >
                  ফাইল সিলেক্ট করুন
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Instructions Panel */}
        <div className="glass-panel p-6 rounded-3xl space-y-4 flex flex-col justify-between shadow-xl">
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Download className="w-4 h-4 text-indigo-400" />
              বাল্ক আপলোড নির্দেশিকা
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              সঠিকভাবে প্রশ্ন যোগ করতে আমাদের টেমপ্লেট ফরম্যাটটি অনুসরণ করুন। আপনি ড্রাফট অথবা পাবলিশড হিসেবে সরাসরি ডেটাবেজে বাল্ক স্টোর করতে পারেন।
            </p>
            <ul className="text-[11px] text-gray-400 mt-3.5 space-y-2 list-disc list-inside">
              <li>বিষয়ের নাম: <span className="text-white">Physics, Chemistry, Biology, Math, ICT</span> হতে হবে।</li>
              <li>প্রতিটি প্রশ্নে অবশ্যই ৪টি করে অপশন থাকতে হবে।</li>
              <li>সঠিক উত্তর অপশন তালিকার সাথে হুবহু মিল থাকতে হবে।</li>
              <li>ডুপ্লিকেট চেক সিস্টেমে ৯০% মিল থাকলে ওয়ার্নিং প্রদর্শন করবে।</li>
            </ul>
          </div>

          <div className="space-y-2 w-full">
            <button 
              onClick={downloadExcelTemplate}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Excel টেমপ্লেট ডাউনলোড করুন
            </button>
            <button 
              onClick={downloadTemplate}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              JSON টেমপ্লেট ডাউনলোড করুন
            </button>
          </div>
        </div>
      </div>

      {/* Result & Preview Section */}
      {result && (
        <div className="glass-panel p-6 rounded-3xl space-y-6 shadow-xl animate-fade-in">
          
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white/2 border border-white/5 text-center">
              <span className="text-[10px] font-bold text-gray-400 uppercase">মোট প্রশ্ন</span>
              <p className="text-2xl font-black text-white mt-0.5">{result.totalQuestions}</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 text-center">
              <span className="text-[10px] font-bold text-emerald-400 uppercase">সঠিক প্রশ্ন</span>
              <p className="text-2xl font-black text-emerald-400 mt-0.5">{result.validQuestions}</p>
            </div>
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/10 text-center">
              <span className="text-[10px] font-bold text-red-400 uppercase">ত্রুটিযুক্ত প্রশ্ন</span>
              <p className="text-2xl font-black text-red-400 mt-0.5">{result.invalidQuestions}</p>
            </div>
          </div>

          {/* Validation Errors Table */}
          {result.errors.length > 0 && (
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/10 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                <AlertTriangle className="w-4 h-4" />
                <span>যাচাইকরণ ত্রুটিসমূহ (Row Details)</span>
              </div>
              <div className="max-h-40 overflow-y-auto pr-1 text-[11px] text-gray-400 space-y-1">
                {result.errors.map((err, idx) => (
                  <div key={idx} className="flex gap-2">
                    <span className="font-bold text-red-400">Row {err.index}:</span>
                    <span>{err.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Override Defaults Settings */}
          <div className="bg-slate-950/40 p-4.5 rounded-2xl border border-white/5 space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">গ্লোবাল ডিফল্ট ওভাররাইড (ঐচ্ছিক)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1">বিষয় (Subject)</label>
                <select
                  value={defaults.overrideSubject}
                  onChange={(e) => setDefaults({ ...defaults, overrideSubject: e.target.value })}
                  className="w-full glass-input px-3 py-2 rounded-xl text-xs text-white"
                >
                  <option value="">ফাইল অনুযায়ী</option>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Biology">Biology</option>
                  <option value="Math">Math</option>
                  <option value="ICT">ICT</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1">শ্রেণী (Class)</label>
                <select
                  value={defaults.overrideClass}
                  onChange={(e) => setDefaults({ ...defaults, overrideClass: e.target.value })}
                  className="w-full glass-input px-3 py-2 rounded-xl text-xs text-white"
                >
                  <option value="">ফাইল অনুযায়ী</option>
                  <option value="11th">11th</option>
                  <option value="12th">12th</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1">লেভেল (Difficulty)</label>
                <select
                  value={defaults.overrideDifficulty}
                  onChange={(e) => setDefaults({ ...defaults, overrideDifficulty: e.target.value })}
                  className="w-full glass-input px-3 py-2 rounded-xl text-xs text-white"
                >
                  <option value="">ফাইল অনুযায়ী</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>
          </div>

          {/* Valid Questions Preview & Select */}
          {result.preview.length > 0 && (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  আমদানিযোগ্য প্রশ্নসমূহ ({result.preview.length} টি)
                </h4>
                <div className="flex items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5 font-bold text-gray-400 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={totalSelectedCount === result.preview.length}
                      onChange={handleToggleSelectAll}
                      className="rounded accent-indigo-600"
                    />
                    সব নির্বাচন করুন
                  </label>
                </div>
              </div>

              <div className="border border-white/5 rounded-2xl overflow-hidden max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/2 text-[10px] uppercase font-bold tracking-wider text-gray-400">
                      <th className="py-3 px-4 text-center w-12">নির্বাচন</th>
                      <th className="py-3 px-4">বিষয়/অধ্যায়</th>
                      <th className="py-3 px-4">প্রশ্ন বিবরণ</th>
                      <th className="py-3 px-4">অপশনসমূহ</th>
                      <th className="py-3 px-4">সঠিক উত্তর</th>
                      <th className="py-3 px-4">ওয়ার্নিং</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {result.preview.map((q, idx) => (
                      <tr key={idx} className={`hover:bg-white/2 transition-colors ${q.duplicateWarning ? 'bg-amber-500/5' : ''}`}>
                        <td className="py-3 px-4 text-center">
                          <input 
                            type="checkbox"
                            checked={!!selectedQuestions[idx]}
                            onChange={() => handleToggleSelectQuestion(idx)}
                            className="rounded accent-indigo-600 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-indigo-400 block">{defaults.overrideSubject || q.subject}</span>
                          <span className="text-[10px] text-gray-500">{q.chapter}</span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-white max-w-[200px] line-clamp-2 mt-1">
                          {q.description}
                        </td>
                        <td className="py-3 px-4 text-gray-400">
                          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
                            {q.options.map((opt, oIdx) => (
                              <div key={oIdx} className="line-clamp-1">
                                <span className="font-bold text-gray-600 mr-0.5">{String.fromCharCode(65 + oIdx)}.</span> {opt}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-400">
                          {q.correctAnswer}
                        </td>
                        <td className="py-3 px-4">
                          {q.duplicateWarning ? (
                            <span className="text-[9px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded-lg flex items-center gap-1">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              ডুপ্লিকেট
                            </span>
                          ) : (
                            <span className="text-gray-500">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center border-t border-white/5 pt-4.5">
            <div className="flex gap-4 items-center">
              <span className="text-xs font-bold text-gray-400">সংরক্ষণ স্ট্যাটাস:</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setSaveStatus('draft')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    saveStatus === 'draft'
                      ? 'bg-slate-700 text-white'
                      : 'bg-white/5 text-gray-400 hover:text-white'
                  }`}
                >
                  ড্রাফট (Draft)
                </button>
                <button
                  onClick={() => setSaveStatus('published')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    saveStatus === 'published'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/5 text-gray-400 hover:text-white'
                  }`}
                >
                  পাবলিশড (Published)
                </button>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setFile(null); setResult(null); }}
                className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                বাতিল করুন
              </button>
              <button
                onClick={handleSaveQuestions}
                disabled={saving || totalSelectedCount === 0}
                className="flex items-center gap-1.5 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-all shadow-md cursor-pointer"
              >
                {saving ? (
                  <Loader className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                {totalSelectedCount} টি প্রশ্ন সংরক্ষণ করুন
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};

export default BulkQuestionUpload;
