import React, { useState } from 'react';
import {
  ChevronRight,
  FolderGit2,
  GitBranch,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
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
    toggleRepoStatus,
    togglingRepoIds,
    setIsCustomTaskModalOpen,
    setSelectedRepo,
    setSelectedIssue,
    issuesCountByRepo,
    jobs,
    pullRequests,
    navigateTo,
    openDiffsExplorer,
    addToast,
  } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all');

  const activeRepoCount = repositories.filter((repo) => repo.isActive).length;

  const filteredRepos = repositories.filter((repo) => {
    const desc = (repo.description || '').toLowerCase();
    const matchesSearch =
      repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      desc.includes(searchQuery.toLowerCase());
    if (scopeFilter === 'on') return matchesSearch && repo.isActive;
    if (scopeFilter === 'off') return matchesSearch && !repo.isActive;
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

  const handleQuickCustomJob = (repo) => {
    setSelectedRepo(repo);
    setSelectedIssue(null);
    navigateTo('new-job');
  };

  const diffReadyCount = jobs.filter((j) => j.hasDiff).length;

  return (
    <section className="page-view space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              GitHub Repositories
            </h1>
            <span className="text-xs font-mono bg-[#EBF4FF] text-[#2C89FC] px-2.5 py-0.5 rounded-full font-semibold border border-[#2C89FC]/20 tabular-nums">
              {repositories.length} Synced
            </span>
            {isAuthenticated && (
              <span className="text-xs font-mono bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-semibold border border-emerald-200 tabular-nums">
                {activeRepoCount} ON
              </span>
            )}
          </div>
          <p className="text-sm text-[#525A65] mt-1">
            Pick a repository to triage open GitHub issues or launch an autonomous coding task.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={triggerSyncRepos}
            disabled={isSyncing}
            className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#525A65] ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Repositories'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCustomModal}
            className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            <span>Custom Prompt Task</span>
          </button>
        </div>
      </div>

      {/* Quick Workspace Navigation Strip when signed in */}
      {isAuthenticated && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="forge-card p-4">
            <div className="text-xs text-[#525A65] font-medium">Synced Repositories</div>
            <div className="text-2xl font-bold text-[#16191C] mt-1 tabular-nums">
              {repositories.length}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('jobs')}
            className="forge-card p-4 text-left hover:border-[#2C89FC]/45 transition-colors cursor-pointer"
          >
            <div className="text-xs text-[#525A65] font-medium">Autonomous Jobs</div>
            <div className="text-2xl font-bold text-[#16191C] mt-1 tabular-nums">{jobs.length}</div>
          </button>
          <button
            type="button"
            onClick={() => openDiffsExplorer()}
            className="forge-card p-4 text-left hover:border-[#2C89FC]/45 transition-colors cursor-pointer"
          >
            <div className="text-xs text-[#525A65] font-medium">Patches / Code Diffs</div>
            <div className="text-2xl font-bold text-[#2C89FC] mt-1 tabular-nums">
              {diffReadyCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('pull-requests')}
            className="forge-card p-4 text-left hover:border-[#2C89FC]/45 transition-colors cursor-pointer"
          >
            <div className="text-xs text-[#525A65] font-medium">Delivered PRs</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {pullRequests.length}
            </div>
          </button>
        </div>
      )}

      {/* Search & Scope Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Filter repositories"
            placeholder="Filter repositories by name..."
            className="forge-field w-full pl-9 pr-3 py-2 rounded-xl text-xs placeholder-[#6B7280]"
          />
        </div>

        <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-white border border-[#E5E7EB] text-xs self-start sm:self-auto">
          {[
            { key: 'all', label: 'All' },
            { key: 'on', label: 'ON' },
            { key: 'off', label: 'OFF' },
            { key: 'public', label: 'Public' },
            { key: 'private', label: 'Private' },
          ].map((scope) => (
            <button
              key={scope.key}
              type="button"
              onClick={() => setScopeFilter(scope.key)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                scopeFilter === scope.key
                  ? 'bg-[#16191C] text-white font-semibold'
                  : 'text-[#525A65] hover:text-[#16191C]'
              }`}
            >
              {scope.label}
            </button>
          ))}
        </div>
      </div>

      {/* Repo Cards Grid / States */}
      {!isAuthenticated ? (
        <div className="forge-card p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-3">
            <h2 className="text-lg font-bold text-[#16191C]">Connect Your GitHub Account</h2>
            <p className="text-sm text-[#525A65] leading-relaxed">
              Authorize AutoPR via GitHub OAuth to sync your repositories, inspect open issues, run Docker sandbox tests, and receive verified Pull Requests.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={loginWithGitHub}
                className="btn-forge btn-forge-primary px-5 py-2.5 rounded-xl text-xs"
              >
                Connect GitHub Repository
              </button>
            </div>
          </div>
          <div className="md:col-span-5 forge-card-muted p-5 space-y-2.5 text-xs text-[#16191C]">
            <div className="font-semibold">3-step workflow once connected</div>
            <div className="text-[#525A65]">1. Sync repositories &amp; pick an issue</div>
            <div className="text-[#525A65]">2. Watch Grok + Docker tests in Live Console</div>
            <div className="text-[#525A65]">3. Audit patches in the Code Diffs tab</div>
          </div>
        </div>
      ) : isLoadingRepos ? (
        <div className="forge-card p-10 text-center text-xs font-mono text-[#525A65]">
          Loading synchronized repositories...
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="forge-card p-10 text-center space-y-3">
          <p className="text-xs font-mono text-[#525A65]">
            {repositories.length === 0
              ? 'No repositories synced yet. Click "Sync Repositories" above to import from GitHub.'
              : 'No repositories match your current filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRepos.map((repo) => {
            const issueCount = issuesCountByRepo[repo.id];
            const isToggling = Boolean(togglingRepoIds[repo.id]);
            const [owner, repoSlug] = (repo.name || '').includes('/')
              ? repo.name.split('/', 2)
              : ['', repo.name];

            return (
              <div
                key={repo.id}
                className={`forge-card p-5 space-y-4 transition-all flex flex-col justify-between ${
                  repo.isActive
                    ? 'hover:border-[#2C89FC]/45'
                    : 'bg-[#FAFAFA] opacity-85 border-[#E5E7EB]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => selectRepoAndLoadIssues(repo)}
                      className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
                    >
                      <span className="w-9 h-9 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#16191C] flex items-center justify-center shrink-0 group-hover:border-[#2C89FC]/40 group-hover:text-[#2C89FC] transition-colors">
                        <FolderGit2 className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 truncate">
                        {owner && (
                          <span className="text-xs font-mono text-[#6B7280]">{owner} / </span>
                        )}
                        <span className="font-semibold text-[15px] text-[#16191C] group-hover:text-[#2C89FC] transition-colors">
                          {repoSlug}
                        </span>
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${
                          repo.isPrivate
                            ? 'bg-[#F7F7F7] text-[#525A65] border-[#E5E7EB]'
                            : 'bg-[#EBF4FF] text-[#2C89FC] border-[#2C89FC]/20'
                        }`}
                      >
                        {repo.isPrivate ? 'Private' : 'Public'}
                      </span>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={repo.isActive}
                        aria-label={`Switch ${repo.name} ${repo.isActive ? 'OFF' : 'ON'}`}
                        disabled={isToggling}
                        onClick={() => toggleRepoStatus(repo, !repo.isActive)}
                        title={
                          repo.isActive
                            ? 'Repository is ON — click to switch OFF'
                            : 'Repository is OFF — click to switch ON'
                        }
                        className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full border text-[11px] font-mono font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                          repo.isActive
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
                            : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#6B7280] hover:bg-[#E5E7EB]/60'
                        }`}
                      >
                        <span
                          className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                            repo.isActive
                              ? 'bg-emerald-500 justify-end'
                              : 'bg-[#CBD5E1] justify-start'
                          }`}
                        >
                          <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                        </span>
                        <span className="min-w-[22px] text-center">
                          {isToggling ? '...' : repo.isActive ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#6B7280] font-mono truncate">{repo.cloneUrl}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-[#E5E7EB] text-xs">
                  <div className="flex items-center gap-3 text-[#525A65] font-mono">
                    <span className="inline-flex items-center gap-1 text-[#16191C]">
                      <GitBranch className="w-3 h-3 text-[#2C89FC]" />
                      <span>{repo.defaultBranch}</span>
                    </span>
                    <span>•</span>
                    <span>{repo.updatedAt}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!repo.isActive}
                      onClick={() => handleQuickCustomJob(repo)}
                      title={
                        repo.isActive
                          ? 'Create custom job on this repository'
                          : 'Switch repository ON before creating a task'
                      }
                      className="btn-forge btn-forge-secondary min-h-[32px] px-2.5 py-1 rounded-lg text-xs gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <PencilLine className="w-3 h-3 text-[#2C89FC]" />
                      <span>Task</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectRepoAndLoadIssues(repo)}
                      className="btn-forge btn-forge-primary min-h-[32px] px-3 py-1 rounded-lg text-xs gap-1"
                    >
                      <span>{issueCount !== undefined ? `Issues (${issueCount})` : 'Issues'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
