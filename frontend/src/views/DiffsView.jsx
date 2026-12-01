import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  FileDiff,
  GitBranch,
  GitPullRequest,
  Plus,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';
import { ACTIVE_JOB_STATUSES, formatRelativeTime, useApp } from '../context/AppContext';
import DiffViewer from '../components/DiffViewer';

export default function DiffsView() {
  const {
    isAuthenticated,
    loginWithGitHub,
    jobs,
    isLoadingJobs,
    loadJobs,
    pullRequests,
    selectedDiffJobId,
    setSelectedDiffJobId,
    jobDiffsById,
    loadingDiffJobId,
    loadJobDiff,
    openJobDetail,
    openPullRequestDetail,
    setIsCustomTaskModalOpen,
    navigateTo,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('with-diff');

  const prById = useMemo(
    () => new Map(pullRequests.map((pr) => [pr.id, pr])),
    [pullRequests]
  );

  const prByJobId = useMemo(() => {
    const map = new Map();
    for (const pr of pullRequests) {
      if (pr.job) map.set(pr.job, pr);
    }
    return map;
  }, [pullRequests]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      const hasCachedDiff = Boolean((jobDiffsById[job.id] || '').trim());
      const hasDiff = job.hasDiff || hasCachedDiff;
      if (scopeFilter === 'with-diff' && !hasDiff) return false;
      if (scopeFilter === 'pr-opened' && job.status !== 'pr_opened' && !job.pullRequestId) {
        return false;
      }
      if (!q) return true;
      return (
        String(job.id).includes(q) ||
        (job.repoName || '').toLowerCase().includes(q) ||
        (job.issueTitle || '').toLowerCase().includes(q) ||
        (job.branchName || '').toLowerCase().includes(q)
      );
    });
  }, [jobDiffsById, jobs, scopeFilter, searchQuery]);

  const activeJobId = useMemo(() => {
    if (selectedDiffJobId && jobs.some((j) => j.id === selectedDiffJobId)) {
      return selectedDiffJobId;
    }
    return filteredJobs[0]?.id || jobs.find((j) => j.hasDiff)?.id || jobs[0]?.id || null;
  }, [filteredJobs, jobs, selectedDiffJobId]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === activeJobId) || null,
    [activeJobId, jobs]
  );

  useEffect(() => {
    if (
      isAuthenticated &&
      activeJobId &&
      jobDiffsById[activeJobId] === undefined &&
      loadingDiffJobId !== activeJobId
    ) {
      loadJobDiff(activeJobId);
    }
  }, [activeJobId, isAuthenticated, jobDiffsById, loadJobDiff, loadingDiffJobId]);

  const handleSelectJob = (jobId) => {
    setSelectedDiffJobId(jobId);
    if (jobDiffsById[jobId] === undefined) {
      loadJobDiff(jobId);
    }
  };

  const handleRefreshAll = async () => {
    await loadJobs();
    if (activeJobId) {
      await loadJobDiff(activeJobId);
    }
  };

  const linkedPr = selectedJob
    ? prById.get(selectedJob.pullRequestId) || prByJobId.get(selectedJob.id) || null
    : null;
  const currentDiff = activeJobId ? jobDiffsById[activeJobId] || '' : '';
  const isDiffLoading = Boolean(activeJobId && loadingDiffJobId === activeJobId);

  return (
    <section className="page-view space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              Code Diffs & Patch Explorer
            </h1>
            <span className="text-xs font-mono bg-[#EBF4FF] text-[#2C89FC] px-2.5 py-0.5 rounded-full font-semibold border border-[#2C89FC]/20 tabular-nums">
              {jobs.filter((j) => j.hasDiff || (jobDiffsById[j.id] || '').trim()).length} Patches
            </span>
          </div>
          <p className="text-sm text-[#525A65] mt-1">
            Inspect multi-file unified patches synthesized by Grok and verified inside Docker before merging.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated && (
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={isLoadingJobs || isDiffLoading}
              className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#525A65] ${
                  isLoadingJobs || isDiffLoading ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              isAuthenticated ? setIsCustomTaskModalOpen(true) : loginWithGitHub()
            }
            className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            <span>New Patch Job</span>
          </button>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="forge-card p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-3">
            <h2 className="text-lg font-bold text-[#16191C]">
              Review Every AI Patch in One Workspace
            </h2>
            <p className="text-sm text-[#525A65] leading-relaxed">
              Connect your GitHub account to browse file-by-file diffs across every autonomous job, inspect line changes, copy patches, and jump directly to opened Pull Requests.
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
            <div className="font-semibold">Included in Code Diffs</div>
            <div className="text-[#525A65]">• Multi-file collapsible patch viewer</div>
            <div className="text-[#525A65]">• Old &amp; new line numbers with wrap toggle</div>
            <div className="text-[#525A65]">• Direct jump to Live Console &amp; GitHub PR</div>
          </div>
        </div>
      ) : jobs.length === 0 ? (
        <div className="forge-card p-10 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#EBF4FF] text-[#2C89FC] flex items-center justify-center mx-auto">
            <FileDiff className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-[#16191C]">No Patch Jobs Yet</h2>
          <p className="text-xs text-[#525A65] max-w-md mx-auto leading-relaxed">
            Pick an open GitHub issue or describe a task in plain English. Once AutoPR generates a patch, its unified diff appears here automatically.
          </p>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo('repos')}
              className="btn-forge btn-forge-primary px-5 py-2 rounded-xl text-xs"
            >
              Browse Repositories
            </button>
            <button
              type="button"
              onClick={() => setIsCustomTaskModalOpen(true)}
              className="btn-forge btn-forge-secondary px-4 py-2 rounded-xl text-xs"
            >
              Describe Custom Task
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Active Code Diff Workspace */}
          <div className="lg:col-span-8 space-y-4 min-w-0">
            {selectedJob ? (
              <>
                <div className="forge-card p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#16191C] text-white tabular-nums">
                          #job-{selectedJob.id}
                        </span>
                        <span className="text-xs font-mono text-[#525A65]">
                          {selectedJob.repoName}
                        </span>
                        {selectedJob.branchName && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-[#F7F7F7] text-[#16191C] px-2.5 py-0.5 rounded-full border border-[#E5E7EB]">
                            <GitBranch className="w-3 h-3 text-[#2C89FC]" />
                            <span>{selectedJob.branchName}</span>
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-bold tracking-[-0.02em] text-[#16191C]">
                        {selectedJob.issueTitle}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openJobDetail(selectedJob.id, 'console')}
                        className="btn-forge btn-forge-secondary min-h-[34px] px-3 py-1.5 rounded-xl text-xs gap-1.5"
                      >
                        <Terminal className="w-3.5 h-3.5 text-[#525A65]" />
                        <span>Live Console</span>
                      </button>

                      {linkedPr && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPullRequestDetail(linkedPr.id)}
                            className="btn-forge btn-forge-secondary min-h-[34px] px-3 py-1.5 rounded-xl text-xs gap-1.5"
                          >
                            <GitPullRequest className="w-3.5 h-3.5 text-[#2C89FC]" />
                            <span>PR #{linkedPr.pr_number}</span>
                          </button>
                          {linkedPr.url && (
                            <a
                              href={linkedPr.url}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-forge btn-forge-primary min-h-[34px] px-3.5 py-1.5 rounded-xl text-xs gap-1"
                            >
                              <span>GitHub</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <DiffViewer
                  diff={currentDiff}
                  isLoading={isDiffLoading}
                  emptyTitle={
                    ACTIVE_JOB_STATUSES.has(selectedJob.status)
                      ? 'Patch generation in progress'
                      : 'No diff stored for this job'
                  }
                  emptyDescription={
                    ACTIVE_JOB_STATUSES.has(selectedJob.status)
                      ? 'AutoPR is still running this job. Open the Live Console to stream real-time Grok synthesis and Docker test logs.'
                      : 'This job ended before producing a verified unified diff. Inspect the Live Console logs to see what happened.'
                  }
                  emptyAction={
                    <button
                      type="button"
                      onClick={() => openJobDetail(selectedJob.id, 'console')}
                      className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Open Live Console</span>
                    </button>
                  }
                />
              </>
            ) : (
              <div className="forge-card p-10 text-center text-xs text-[#525A65]">
                Select a pull request or job from the right panel to inspect its code diff.
              </div>
            )}
          </div>

          {/* Right Panel: Linked Pull Request & Scrollable PR / Job List */}
          <aside className="lg:col-span-4 space-y-4 min-w-0">
            {linkedPr && (
              <div className="forge-card p-4 space-y-3 border-[#2C89FC]/25 bg-[#F8FBFF]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitPullRequest className="w-4 h-4 text-[#2C89FC] shrink-0" />
                    <span className="text-xs font-mono font-bold text-[#16191C]">
                      PR #{linkedPr.pr_number}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border font-semibold uppercase ${
                      (linkedPr.status || 'open').toLowerCase() === 'merged'
                        ? 'bg-[#EBF4FF] text-[#2C89FC] border-[#2C89FC]/25'
                        : (linkedPr.status || 'open').toLowerCase() === 'closed'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {linkedPr.status || 'open'}
                  </span>
                </div>

                <div className="text-xs font-semibold text-[#16191C] leading-snug line-clamp-2">
                  {linkedPr.title || selectedJob?.issueTitle}
                </div>

                {(linkedPr.head_branch || linkedPr.base_branch) && (
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#525A65] truncate">
                    <span className="truncate">{linkedPr.head_branch || 'branch'}</span>
                    <span>→</span>
                    <span className="shrink-0">{linkedPr.base_branch || 'main'}</span>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openPullRequestDetail(linkedPr.id)}
                    className="btn-forge btn-forge-secondary flex-1 min-h-[32px] px-3 py-1 rounded-lg text-xs"
                  >
                    PR Details
                  </button>
                  {linkedPr.url && (
                    <a
                      href={linkedPr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-forge btn-forge-primary min-h-[32px] px-3 py-1 rounded-lg text-xs gap-1"
                    >
                      <span>GitHub</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="forge-card p-4 space-y-3.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search pull requests and patches by job, repo, or branch"
                  placeholder="Filter #id, repo, branch..."
                  className="forge-field w-full pl-8 pr-3 py-2 rounded-xl text-xs placeholder-[#6B7280]"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-[11px] font-medium">
                {[
                  { id: 'with-diff', label: 'With Diff' },
                  { id: 'pr-opened', label: 'PR Opened' },
                  { id: 'all', label: 'All Jobs' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScopeFilter(tab.id)}
                    className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                      scopeFilter === tab.id
                        ? 'bg-white text-[#16191C] font-semibold shadow-xs border border-[#E5E7EB]'
                        : 'text-[#525A65] hover:text-[#16191C]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div
                data-lenis-prevent
                className="space-y-2 max-h-[560px] overflow-y-auto overscroll-contain pr-1"
              >
                {filteredJobs.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] space-y-2">
                    <p className="text-xs text-[#525A65]">No pull requests or jobs match this filter.</p>
                    {scopeFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setScopeFilter('all')}
                        className="text-xs font-semibold text-[#2C89FC] hover:underline cursor-pointer"
                      >
                        Show all jobs ({jobs.length})
                      </button>
                    )}
                  </div>
                ) : (
                  filteredJobs.map((job) => {
                    const isSelected = job.id === activeJobId;
                    const isActive = ACTIVE_JOB_STATUSES.has(job.status);
                    const rowPr = prById.get(job.pullRequestId) || prByJobId.get(job.id) || null;
                    let statusBadge = 'bg-[#F7F7F7] text-[#525A65] border-[#E5E7EB]';
                    if (job.status === 'pr_opened' || job.status === 'done') {
                      statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    } else if (job.status === 'failed' || job.status === 'cancelled') {
                      statusBadge = 'bg-red-50 text-red-700 border-red-200';
                    } else if (isActive) {
                      statusBadge = 'bg-[#EBF4FF] text-[#2C89FC] border-[#2C89FC]/25';
                    }

                    return (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => handleSelectJob(job.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                          isSelected
                            ? 'bg-[#EBF4FF]/70 border-[#2C89FC]'
                            : 'bg-white border-[#E5E7EB] hover:bg-[#F7F7F7]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-mono font-semibold text-[#16191C] tabular-nums">
                              #job-{job.id}
                            </span>
                            {rowPr && (
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#EBF4FF] text-[#2C89FC]">
                                PR #{rowPr.pr_number}
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full border font-semibold uppercase ${statusBadge}`}
                          >
                            {job.status}
                          </span>
                        </div>
                        <div className="font-semibold text-xs text-[#16191C] line-clamp-2 leading-snug">
                          {job.issueTitle}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#525A65]">
                          <span className="truncate">{job.repoName}</span>
                          <span className="shrink-0">{formatRelativeTime(job.createdAt)}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
