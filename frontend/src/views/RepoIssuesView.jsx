import React from 'react';
import { useApp } from '../context/AppContext';

export default function RepoIssuesView() {
  const {
    selectedRepo,
    issues,
    issuesLoading,
    issuesError,
    navigateTo,
    setSelectedIssue,
    setIsCustomTaskModalOpen,
    loadRepoIssues,
  } = useApp();

  const handleSelectIssue = (issue) => {
    setSelectedIssue(issue);
    navigateTo('new-job');
  };

  return (
    <section className="page-view space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
        <button onClick={() => navigateTo('repos')} className="hover:text-white flex items-center gap-1">
          <span>← Back to Repositories</span>
        </button>
        <span>/</span>
        <span className="text-white font-mono">{selectedRepo?.name || 'Repository'}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">Select an Issue to Resolve</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Pick an open GitHub issue for AutoPR to investigate, patch with Grok, test in Docker, and PR.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedRepo && (
            <button
              onClick={() => loadRepoIssues(selectedRepo)}
              disabled={issuesLoading}
              className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-semibold gap-2 disabled:opacity-50"
            >
              <span>{issuesLoading ? 'Refreshing...' : 'Refresh Issues'}</span>
            </button>
          )}
          <button
            onClick={() => setIsCustomTaskModalOpen(true)}
            className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-white border border-[#1F2432] rounded-lg text-xs font-semibold gap-2"
          >
            <svg className="w-3.5 h-3.5 text-[#F43F5E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 20h9"></path>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
            </svg>
            <span>Describe Custom Task Instead</span>
          </button>
        </div>
      </div>

      {/* Issues List */}
      {issuesLoading ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center text-xs font-mono text-[#94A3B8]">
          Loading open GitHub issues for {selectedRepo?.name}...
        </div>
      ) : issuesError ? (
        <div className="glass-card p-6 rounded-xl border border-[#1F2432] space-y-3 text-center">
          <p className="text-xs font-mono text-amber-300">{issuesError}</p>
          <button
            onClick={() => setIsCustomTaskModalOpen(true)}
            className="btn-saas px-4 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Describe Custom Task Instead
          </button>
        </div>
      ) : issues.length === 0 ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center space-y-3">
          <p className="text-xs font-mono text-[#94A3B8]">
            No open issues found on {selectedRepo?.name || 'this repository'}.
          </p>
          <button
            onClick={() => setIsCustomTaskModalOpen(true)}
            className="btn-saas px-4 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Describe Custom Task Instead
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className="glass-card p-4 rounded-xl border border-[#1F2432] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-slate-600 transition-colors"
            >
              <div className="space-y-1.5 flex-grow">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-[#94A3B8]">#{issue.number}</span>
                  <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">{issue.title}</h3>
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed max-w-2xl">{issue.description}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {issue.labels.map((label) => (
                    <span key={label} className="text-[10px] font-mono bg-[#161A26] text-slate-300 px-2 py-0.5 rounded border border-[#1F2432]">
                      {label}
                    </span>
                  ))}
                  <span className="text-[11px] font-mono text-[#94A3B8] ml-2">
                    Opened {issue.createdAt} by @{issue.author}
                  </span>
                </div>
              </div>

              <button
                onClick={() => handleSelectIssue(issue)}
                className="btn-saas px-4 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold gap-2 shrink-0 shadow-md"
              >
                <span>Dispatch AutoPR</span>
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
