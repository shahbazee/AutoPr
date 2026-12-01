import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  WrapText,
} from 'lucide-react';

function parseUnifiedDiff(diffText, fallbackName = 'Patch Output') {
  if (!diffText || !diffText.trim()) {
    return { files: [], totalAdded: 0, totalDeleted: 0 };
  }

  const rawLines = diffText.split('\n');
  const files = [];
  let current = null;
  let oldLine = 0;
  let newLine = 0;

  const ensureFile = (name) => {
    if (!current) {
      current = {
        id: `file-${files.length}`,
        name: name || fallbackName,
        added: 0,
        deleted: 0,
        rawLines: [],
        rows: [],
      };
      files.push(current);
    }
    return current;
  };

  for (const line of rawLines) {
    if (line.startsWith('diff --git ')) {
      const match = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
      const fileName = match ? match[2] : line.slice(11).trim();
      current = {
        id: `file-${files.length}-${fileName}`,
        name: fileName || fallbackName,
        added: 0,
        deleted: 0,
        rawLines: [line],
        rows: [{ type: 'meta', oldNum: '', newNum: '', text: line }],
      };
      files.push(current);
      oldLine = 0;
      newLine = 0;
      continue;
    }

    const fileObj = ensureFile(fallbackName);
    fileObj.rawLines.push(line);

    if (line.startsWith('+++ b/')) {
      const cleanName = line.slice(6).trim();
      if (cleanName && fileObj.name === fallbackName) {
        fileObj.name = cleanName;
      }
      fileObj.rows.push({ type: 'meta', oldNum: '', newNum: '', text: line });
    } else if (
      line.startsWith('+++ ') &&
      !line.startsWith('+++ /dev/null') &&
      fileObj.name === fallbackName
    ) {
      fileObj.name = line.slice(4).trim();
      fileObj.rows.push({ type: 'meta', oldNum: '', newNum: '', text: line });
    } else if (
      line.startsWith('index ') ||
      line.startsWith('--- ') ||
      line.startsWith('new file mode') ||
      line.startsWith('deleted file mode')
    ) {
      fileObj.rows.push({ type: 'meta', oldNum: '', newNum: '', text: line });
    } else if (line.startsWith('@@')) {
      const hunkMatch = line.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/);
      if (hunkMatch) {
        oldLine = Number.parseInt(hunkMatch[1], 10);
        newLine = Number.parseInt(hunkMatch[2], 10);
      }
      fileObj.rows.push({ type: 'meta', oldNum: '...', newNum: '...', text: line });
    } else if (line.startsWith('+')) {
      fileObj.added += 1;
      fileObj.rows.push({
        type: 'add',
        oldNum: '',
        newNum: newLine || '',
        text: line,
      });
      if (newLine > 0) newLine += 1;
    } else if (line.startsWith('-')) {
      fileObj.deleted += 1;
      fileObj.rows.push({
        type: 'del',
        oldNum: oldLine || '',
        newNum: '',
        text: line,
      });
      if (oldLine > 0) oldLine += 1;
    } else {
      fileObj.rows.push({
        type: 'ctx',
        oldNum: oldLine || '',
        newNum: newLine || '',
        text: line,
      });
      if (oldLine > 0) oldLine += 1;
      if (newLine > 0) newLine += 1;
    }
  }

  let totalAdded = 0;
  let totalDeleted = 0;
  for (const f of files) {
    totalAdded += f.added;
    totalDeleted += f.deleted;
  }

  return { files, totalAdded, totalDeleted };
}

export default function DiffViewer({
  diff = '',
  fileName = 'Patch Output',
  isLoading = false,
  emptyTitle = 'No unified diff available yet',
  emptyDescription = 'The verified code diff is stored once Grok synthesizes a patch and tests execute in the Docker sandbox.',
  emptyAction = null,
}) {
  const [selectedFileId, setSelectedFileId] = useState('all');
  const [collapsedFiles, setCollapsedFiles] = useState({});
  const [wrapLines, setWrapLines] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const parsed = useMemo(() => parseUnifiedDiff(diff, fileName), [diff, fileName]);

  const visibleFiles =
    selectedFileId === 'all'
      ? parsed.files
      : parsed.files.filter((f) => f.id === selectedFileId);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? '' : curr));
    }, 1800);
  };

  const toggleCollapse = (id) => {
    setCollapsedFiles((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (isLoading) {
    return (
      <div className="forge-card p-8 text-center space-y-2">
        <div className="text-xs font-mono text-[#525A65]">Loading unified diff patch...</div>
      </div>
    );
  }

  if (parsed.files.length === 0) {
    return (
      <div className="forge-card p-8 text-center space-y-3">
        <div className="w-10 h-10 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#525A65] flex items-center justify-center mx-auto">
          <FileCode2 className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-[#16191C]">{emptyTitle}</h3>
        <p className="text-xs text-[#525A65] max-w-md mx-auto leading-relaxed">
          {emptyDescription}
        </p>
        {emptyAction && <div className="pt-1">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Top Summary & File Filter Toolbar */}
      <div className="forge-card p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#16191C]">
            {parsed.files.length} {parsed.files.length === 1 ? 'file' : 'files'} changed
          </span>
          <span className="font-mono text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold tabular-nums">
            +{parsed.totalAdded}
          </span>
          <span className="font-mono text-[11px] text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full font-semibold tabular-nums">
            -{parsed.totalDeleted}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWrapLines((prev) => !prev)}
            className={`min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              wrapLines
                ? 'bg-[#EBF4FF] text-[#2C89FC] border-[#2C89FC]/30'
                : 'bg-white text-[#525A65] border-[#E5E7EB] hover:text-[#16191C] hover:bg-[#F7F7F7]'
            }`}
          >
            <WrapText className="w-3.5 h-3.5" />
            <span>{wrapLines ? 'Wrapped' : 'Wrap'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopy(diff, 'all')}
            className="min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-[#16191C] hover:bg-[#272B30] text-white transition-colors cursor-pointer"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied Patch</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Full Diff</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Multi-file Jump Pills */}
      {parsed.files.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedFileId('all')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              selectedFileId === 'all'
                ? 'bg-[#16191C] text-white'
                : 'bg-white text-[#525A65] border border-[#E5E7EB] hover:text-[#16191C]'
            }`}
          >
            All files ({parsed.files.length})
          </button>
          {parsed.files.map((file) => {
            const active = selectedFileId === file.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedFileId(active ? 'all' : file.id)}
                className={`px-3 py-1 rounded-full text-xs font-mono transition-colors cursor-pointer inline-flex items-center gap-2 ${
                  active
                    ? 'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/35 font-semibold'
                    : 'bg-white text-[#16191C] border border-[#E5E7EB] hover:bg-[#F7F7F7]'
                }`}
              >
                <span className="truncate max-w-[220px]">{file.name}</span>
                <span className="text-[10px] text-emerald-700">+{file.added}</span>
                <span className="text-[10px] text-red-600">-{file.deleted}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Per-File Dark #16191C Code Blocks */}
      <div className="space-y-3">
        {visibleFiles.map((file) => {
          const isCollapsed = Boolean(collapsedFiles[file.id]);
          const fileCopyKey = `file-${file.id}`;
          return (
            <div
              key={file.id}
              className="bg-[#16191C] rounded-2xl border border-[#272B30] overflow-hidden"
            >
              <div className="bg-[#1E2226] px-3.5 py-2.5 border-b border-[#2A2F36] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => toggleCollapse(file.id)}
                  className="flex items-center gap-2 min-w-0 text-left text-white hover:text-[#93C5FD] transition-colors cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  )}
                  <FileCode2 className="w-4 h-4 text-[#2C89FC] shrink-0" />
                  <span className="text-xs font-mono font-medium truncate">{file.name}</span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/25 tabular-nums">
                    +{file.added}
                  </span>
                  <span className="text-[11px] font-mono text-red-300 bg-red-500/15 px-2 py-0.5 rounded-full border border-red-500/25 tabular-nums">
                    -{file.deleted}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(file.rawLines.join('\n'), fileCopyKey)}
                    aria-label={`Copy diff for ${file.name}`}
                    className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {copiedKey === fileCopyKey ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {!isCollapsed && (
                <div
                  data-lenis-prevent
                  className="forge-dark-scroll overflow-x-auto max-h-[540px] overflow-y-auto bg-[#16191C] font-mono text-xs leading-relaxed"
                >
                  <table className="w-full border-collapse">
                    <tbody>
                      {file.rows.map((row, idx) => {
                        let rowBg = '';
                        let textClass = 'text-[#D1D5DB]';
                        if (row.type === 'meta') {
                          rowBg = 'diff-line-meta';
                          textClass = 'text-[#93C5FD]';
                        } else if (row.type === 'add') {
                          rowBg = 'diff-line-add';
                          textClass = 'text-[#6EE7B7]';
                        } else if (row.type === 'del') {
                          rowBg = 'diff-line-del';
                          textClass = 'text-[#FCA5A5]';
                        }

                        return (
                          <tr key={idx} className={rowBg}>
                            <td className="select-none text-right px-2.5 py-0.5 text-[11px] text-[#6B7280] w-11 border-r border-[#23272D] tabular-nums align-top">
                              {row.oldNum}
                            </td>
                            <td className="select-none text-right px-2.5 py-0.5 text-[11px] text-[#6B7280] w-11 border-r border-[#23272D] tabular-nums align-top">
                              {row.newNum}
                            </td>
                            <td
                              className={`px-3 py-0.5 ${textClass} ${
                                wrapLines ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
                              }`}
                            >
                              {row.text || ' '}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
