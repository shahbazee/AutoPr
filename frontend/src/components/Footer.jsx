import React from 'react';

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-[#1F2432] bg-[#090A0F]/80 py-8 text-xs font-mono text-[#94A3B8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-[#F43F5E] text-white flex items-center justify-center font-bold text-[10px]">
            A
          </div>
          <span>AutoPR AI GitHub Agent • Django REST Framework Backend</span>
        </div>
        <div className="flex items-center gap-6">
          <span>xAI Grok Code Engine</span>
          <span>Docker Sandbox v26.1</span>
          <span className="text-emerald-400">All Systems Operational</span>
        </div>
      </div>
    </footer>
  );
}
