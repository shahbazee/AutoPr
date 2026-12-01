import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, PencilLine, RefreshCw, Search } from 'lucide-react';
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

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLabel, setSelectedLabel] = useState('all');

  const availableLabels = useMemo(() => {
    const set = new Set();
    for (const issue of issues) {
      for (const lbl of issue.labels || []) {
        if (lbl) set.add(lbl);
      }
    }
    return Array.from(set).slice(0, 8);
  }, [issues]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (selectedLabel !== 'all' && !(issue.labels || []).includes(selectedLabel)) {
        return false;
      }
      if (!q) return true;
      return (
        String(issue.number).includes(q) ||
        (issue.title || '').toLowerCase().includes(q) ||
        (issue.description || '').toLowerCase().includes(q) ||
        (issue.author || '').toLowerCase().includes(q)
      );
    });
  }, [issues, searchQuery, selectedLabel]);

  const handleSelectIssue = (issue) => {
    setSelectedIssue(issue);
    navigateTo('new-job');
  };

  return (
    <section className="page-view space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#525A65]">
        <button
          type="button"
          onClick={() => navigateTo('repos')}
          className="hover:text-[#16191C] flex items-center gap-1.5 font-medium cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Repositories</span>
        </button>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#16191C] font-mono font-semibold">
          {selectedRepo?.name || 'Repository'}
        </span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              Select an Issue to Resolve
            </h1>
            <span className="text-xs font-mono bg-[#EBF4FF] text-[#2C89FC] px-2.5 py-0.5 rounded-full font-semibold border border-[#2C89FC]/20 tabular-nums">
              {issues.length} Open
            </span>
          </div>
          <p className="text-sm text-[#525A65] mt-1">
            Pick an open GitHub issue for AutoPR to investigate, patch with Grok, test in Docker, and open a PR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedRepo && (
            <button
              type="button"
              onClick={() => loadRepoIssues(selectedRepo)}
              disabled={issuesLoading}
              className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#525A65] ${issuesLoading ? 'animate-spin' : ''}`}
              />
              <span>{issuesLoading ? 'Refreshing...' : 'Refresh Issues'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsCustomTaskModalOpen(true)}
            className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-2"
          >
            <PencilLine className="w-3.5 h-3.5 text-[#2C89FC]" />
            <span>Describe Custom Task</span>
          </button>
        </div>
      </div>

      {/* Search & Label Filters */}
      {!issuesLoading && issues.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search open issues"
              placeholder="Search #number, title, or author..."
              className="forge-field w-full pl-9 pr-3 py-2 rounded-xl text-xs placeholder-[#6B7280]"
            />
          </div>

          {availableLabels.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedLabel('all')}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  selectedLabel === 'all'
                    ? 'bg-[#16191C] text-white'
                    : 'bg-white text-[#525A65] border border-[#E5E7EB] hover:text-[#16191C]'
                }`}
              >
                All labels
              </button>
              {availableLabels.map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setSelectedLabel(selectedLabel === lbl ? 'all' : lbl)}
                  className={`px-3 py-1 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                    selectedLabel === lbl
                      ? 'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/30 font-semibold'
                      : 'bg-white text-[#525A65] border border-[#E5E7EB] hover:text-[#16191C]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Issues List */}
      {issuesLoading ? (
        <div className="forge-card p-10 text-center text-xs font-mono text-[#525A65]">
          Loading open GitHub issues for {selectedRepo?.name}...
        </div>
      ) : issuesError ? (
        <div className="forge-card p-8 space-y-4 text-center">
          <p className="text-xs font-mono text-amber-700 bg-amber-50 border border-amber-200 inline-block px-3 py-1.5 rounded-lg">
            {issuesError}
          </p>
          <div>
            <button
              type="button"
              onClick={() => setIsCustomTaskModalOpen(true)}
              className="btn-forge btn-forge-primary px-5 py-2 rounded-xl text-xs"
            >
              Describe Custom Task Instead
            </button>
          </div>
        </div>
      ) : filteredIssues.length === 0 ? (
        <div className="forge-card p-10 text-center space-y-4">
          <p className="text-xs font-mono text-[#525A65]">
            {issues.length === 0
              ? `No open issues found on ${selectedRepo?.name || 'this repository'}.`
              : 'No open issues match your current search or label filter.'}
          </p>
          <button
            type="button"
            onClick={() => setIsCustomTaskModalOpen(true)}
            className="btn-forge btn-forge-primary px-5 py-2 rounded-xl text-xs"
          >
            Describe Custom Task Instead
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredIssues.map((issue) => (
            <div
              key={issue.id}
              className="forge-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-[#2C89FC]/45 transition-colors"
            >
              <div className="space-y-2 flex-grow min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-mono font-semibold text-[#2C89FC] bg-[#EBF4FF] px-2.5 py-0.5 rounded-full border border-[#2C89FC]/20">
                    #{issue.number}
                  </span>
                  <h3 className="font-semibold text-[15px] text-[#16191C]">{issue.title}</h3>
                </div>
                <p className="text-xs text-[#525A65] leading-relaxed max-w-2xl line-clamp-2">
                  {issue.description}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {issue.labels.map((label) => (
                    <span
                      key={label}
                      className="text-[11px] font-mono bg-[#F7F7F7] text-[#525A65] px-2.5 py-0.5 rounded-full border border-[#E5E7EB]"
                    >
                      {label}
                    </span>
                  ))}
                  <span className="text-[11px] font-mono text-[#6B7280]">
                    Opened {issue.createdAt} by @{issue.author}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSelectIssue(issue)}
                className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-2 shrink-0"
              >
                <span>Solve with AutoPR</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
