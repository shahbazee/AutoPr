import React from 'react';

export default function DiffViewer({ diff = '', fileName = 'Patch Output' }) {
  const lines = diff ? diff.split('\n') : [];

  let addedCount = 0;
  let deletedCount = 0;
  let detectedFile = '';

  for (const line of lines) {
    if (line.startsWith('+++ b/') && !detectedFile) {
      detectedFile = line.slice(6).trim();
    } else if (line.startsWith('+++ ') && !line.startsWith('+++ /dev/null') && !detectedFile) {
      detectedFile = line.slice(4).trim();
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      addedCount += 1;
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      deletedCount += 1;
    }
  }

  const headerFile = detectedFile || fileName;

  return (
    <div className="glass-card rounded-xl border border-[#1F2432] overflow-hidden">
      <div className="bg-[#11141D] px-4 py-2.5 border-b border-[#1F2432] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-3.5 h-3.5 text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
          </svg>
          <span className="text-xs font-mono font-bold text-white">{headerFile}</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-bold">
          +{addedCount} / -{deletedCount} lines
        </span>
      </div>

      <div className="p-3 bg-[#0A0C11] font-mono text-xs space-y-0.5 overflow-x-auto leading-relaxed max-h-72 overflow-y-auto">
        {lines.length === 0 ? (
          <div className="text-[#94A3B8] px-2 py-3">
            No unified diff available yet. The verified diff is saved once sandbox tests pass.
          </div>
        ) : (
          lines.map((line, idx) => {
            let lineClass = 'text-[#94A3B8] px-2 py-0.5 whitespace-pre';
            if (
              line.startsWith('diff --git') ||
              line.startsWith('index ') ||
              line.startsWith('--- ') ||
              line.startsWith('+++ ') ||
              line.startsWith('@@')
            ) {
              lineClass = 'diff-line-meta px-2 py-0.5 whitespace-pre';
            } else if (line.startsWith('+')) {
              lineClass = 'diff-line-add px-2 py-0.5 whitespace-pre';
            } else if (line.startsWith('-')) {
              lineClass = 'diff-line-del px-2 py-0.5 whitespace-pre';
            }

            return (
              <div key={idx} className={lineClass}>
                {line || ' '}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
