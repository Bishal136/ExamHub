import React from 'react';
import { Clock } from 'lucide-react';

const Timer = ({ timeLeft, maxTime }) => {
  const percent = maxTime > 0 ? (timeLeft / maxTime) * 100 : 0;
  
  // Calculate SVG stroke offset
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  // Determine colors based on time percentage
  let strokeColor = 'stroke-emerald-500';
  let glowColor = 'shadow-emerald-500/20';
  let textColor = 'text-emerald-400';
  let bgColor = 'bg-emerald-500/10';

  if (percent <= 20) {
    strokeColor = 'stroke-rose-500';
    glowColor = 'shadow-rose-500/30';
    textColor = 'text-rose-400 animate-pulse';
    bgColor = 'bg-rose-500/15';
  } else if (percent <= 50) {
    strokeColor = 'stroke-amber-500';
    glowColor = 'shadow-amber-500/20';
    textColor = 'text-amber-400';
    bgColor = 'bg-amber-500/10';
  }

  return (
    <div className={`flex items-center gap-3.5 px-4 py-2.5 rounded-2xl border border-white/5 glass-panel shadow-lg ${glowColor}`}>
      <div className="relative w-14 h-14 flex items-center justify-center">
        {/* Progress Circle background */}
        <svg className="absolute w-full h-full -rotate-90">
          <circle
            cx="28"
            cy="28"
            r={radius}
            className="stroke-white/5 fill-transparent"
            strokeWidth="3.5"
          />
          {/* Progress Circle foreground */}
          <circle
            cx="28"
            cy="28"
            r={radius}
            className={`fill-transparent transition-all duration-1000 ease-linear ${strokeColor}`}
            strokeWidth="3.5"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <span className={`text-base font-black tracking-tight z-10 ${textColor}`}>
          {timeLeft}s
        </span>
      </div>
      
      <div>
        <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">সময় বাকি</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <Clock className={`w-3.5 h-3.5 ${textColor}`} />
          <span className="text-xs font-bold text-gray-200">তাড়াতাড়ি উত্তর দাও!</span>
        </div>
      </div>
    </div>
  );
};

export default Timer;
