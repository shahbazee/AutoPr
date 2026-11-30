import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function ReposView() {
  const {
    repositories,
    isLoadingRepos,
    isAuthenticated,
    loginWithGitHub,
    selectRepoAndLoadIssues,
    triggerSyncRepos,
    isSyncing,
    setIsCustomTaskModalOpen,
    issuesCountByRepo,
    addToast,
  } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all');

  const filteredRepos = repositories.filter((repo) => {
    const desc = (repo.description || '').toLowerCase();
    const matchesSearch =
      repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      desc.includes(searchQuery.toLowerCase());
    if (scopeFilter === 'public') return matchesSearch && !repo.isPrivate;
    if (scopeFilter === 'private') return matchesSearch && repo.isPrivate;
    return matchesSearch;
  });

  const handleOpenCustomModal = () => {
    if (!isAuthenticated) {
      addToast('Please connect your GitHub account first.', 'info');
      loginWithGitHub();
      return;
    }
    setIsCustomTaskModalOpen(true);
  };

  return (
    <section className="page-view space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">GitHub Repositories</h1>
            <span className="text-xs font-mono bg-[#2E0A15] text-[#F43F5E] px-2.5 py-0.5 rounded-full font-bold border border-[#F43F5E]/20">
              {repositories.length} Connected
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Select a synchronized repository to triage open issues or dispatch a custom prompt task.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            onClick={triggerSyncRepos}
            disabled={isSyncing}
            className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-semibold gap-2 disabled:opacity-50"
          >
            <svg className={`w-3.5 h-3.5 text-[#94A3B8] ${isSyncing ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            <span>{isSyncing ? 'Syncing...' : 'Sync Repositories'}</span>
          </button>

          <button
            onClick={handleOpenCustomModal}
            className="btn-saas px-3.5 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold gap-2"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>Custom Prompt Task</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <svg className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter repositories..."
            className="w-full pl-9 pr-3 py-1.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs text-white placeholder-[#94A3B8] focus:outline-none focus:border-[#F43F5E]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto text-xs">
          <button
            onClick={() => setScopeFilter('all')}
            className={`px-3 py-1 rounded font-medium transition-colors ${scopeFilter === 'all' ? 'bg-[#161A26] text-white border border-[#1F2432]' : 'text-[#94A3B8] hover:text-white'}`}
          >
            All
          </button>
          <button
            onClick={() => setScopeFilter('public')}
            className={`px-3 py-1 rounded font-medium transition-colors ${scopeFilter === 'public' ? 'bg-[#161A26] text-white border border-[#1F2432]' : 'text-[#94A3B8] hover:text-white'}`}
          >
            Public
          </button>
          <button
            onClick={() => setScopeFilter('private')}
            className={`px-3 py-1 rounded font-medium transition-colors ${scopeFilter === 'private' ? 'bg-[#161A26] text-white border border-[#1F2432]' : 'text-[#94A3B8] hover:text-white'}`}
          >
            Private
          </button>
        </div>
      </div>

      {/* Repo Cards Grid / States */}
      {!isAuthenticated ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center space-y-4">
          <h3 className="font-bold text-base text-white font-['Plus_Jakarta_Sans']">
            Connect Your GitHub Account
          </h3>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Authorize with GitHub OAuth to synchronize your repositories and dispatch AutoPR jobs.
          </p>
          <button
            onClick={loginWithGitHub}
            className="btn-saas px-5 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Connect GitHub Repository
          </button>
        </div>
      ) : isLoadingRepos ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center text-xs font-mono text-[#94A3B8]">
          Loading synchronized repositories...
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center space-y-3">
          <p className="text-xs font-mono text-[#94A3B8]">
            {repositories.length === 0
              ? 'No repositories synced yet. Click "Sync Repositories" to import from GitHub.'
              : 'No repositories match your current filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRepos.map((repo) => {
            const issueCount = issuesCountByRepo[repo.id];
            return (
              <div
                key={repo.id}
                className="glass-card p-5 rounded-xl border border-[#1F2432] space-y-4 hover:border-slate-600 transition-all flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      onClick={() => selectRepoAndLoadIssues(repo)}
                      className="font-bold text-sm text-white hover:text-[#F43F5E] transition-colors text-left font-['Plus_Jakarta_Sans']"
                    >
                      {repo.name}
                    </button>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${repo.isPrivate ? 'bg-[#161A26] text-[#94A3B8]' : 'bg-[#F43F5E]/10 text-[#F43F5E] border border-[#F43F5E]/20'}`}>
                        {repo.isPrivate ? 'Private' : 'Public'}
                      </span>
                      <div className="flex items-center gap-1 text-xs font-mono text-[#94A3B8]">
                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        <span>{repo.isActive ? 'Active' : 'Inactive'}</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed font-mono truncate">{repo.cloneUrl}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#1F2432] text-xs">
                  <div className="flex items-center gap-3 text-[#94A3B8] font-mono">
                    <span>Branch: <strong className="text-slate-200">{repo.defaultBranch}</strong></span>
                    <span>{repo.updatedAt}</span>
                  </div>

                  <button
                    onClick={() => selectRepoAndLoadIssues(repo)}
                    className="btn-saas px-3 py-1 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded text-xs font-bold gap-1.5 shadow-sm"
                  >
                    <span>{issueCount !== undefined ? `Issues (${issueCount})` : 'Issues'}</span>
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
