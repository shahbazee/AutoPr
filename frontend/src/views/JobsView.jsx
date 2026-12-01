import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  FileDiff,
  GitBranch,
  GitPullRequest,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';
import { ACTIVE_JOB_STATUSES, formatRelativeTime, useApp } from '../context/AppContext';

export default function JobsView() {
  const {
    jobs,
    isLoadingJobs,
    loadJobs,
    pullRequests,
    usageRecords,
    isAuthenticated,
    loginWithGitHub,
    openJobDetail,
    openDiffsExplorer,
    openPullRequestDetail,
    handleCancelJob,
    isCancellingJob,
    navigateTo,
  } = useApp();
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const matchesFilter = (job, type) => {
    if (type === 'all') return true;
    if (type === 'running') {
      return ['queued', 'cloning', 'analyzing', 'coding', 'retrying', 'pushing'].includes(
        job.status
      );
    }
    if (type === 'testing') return job.status === 'testing';
    if (type === 'done') return job.status === 'done' || job.status === 'pr_opened';
    if (type === 'failed') return job.status === 'failed' || job.status === 'cancelled';
    return job.status === type;
  };

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((j) => {
      if (!matchesFilter(j, filterType)) return false;
      if (!q) return true;
      return (
        String(j.id).includes(q) ||
        (j.repoName || '').toLowerCase().includes(q) ||
        (j.issueTitle || '').toLowerCase().includes(q) ||
        (j.branchName || '').toLowerCase().includes(q)
      );
    });
  }, [filterType, jobs, searchQuery]);

  const passedCount = jobs.filter((j) => j.status === 'done' || j.status === 'pr_opened').length;
  const failedCount = jobs.filter((j) => j.status === 'failed').length;
  const finishedCount = passedCount + failedCount;
  const passRate = finishedCount > 0 ? `${((passedCount / finishedCount) * 100).toFixed(1)}%` : '—';

  const usageByJobId = new Map();
  let totalCharged = 0;
  for (const record of usageRecords) {
    const amount = Number.parseFloat(record.amount_charged || record.llm_cost || 0) || 0;
    totalCharged += amount;
    if (record.job) {
      usageByJobId.set(record.job, (usageByJobId.get(record.job) || 0) + amount);
    }
  }

  const getJobCost = (job) => {
    const usageVal = usageByJobId.get(job.id);
    if (usageVal !== undefined && usageVal > 0) return usageVal;
    if (job.totalCost !== null && job.totalCost !== undefined) return job.totalCost;
    return usageVal ?? 0;
  };

  const costedJobs = jobs.filter((j) => getJobCost(j) > 0);
  const totalJobsSpend =
    usageRecords.length > 0
      ? totalCharged
      : costedJobs.reduce((sum, j) => sum + getJobCost(j), 0);
  const avgDenominator =
    usageRecords.length > 0 ? usageRecords.length : costedJobs.length;
  const avgCost =
    avgDenominator > 0 ? `$${(totalJobsSpend / avgDenominator).toFixed(4)}` : '$0.0000';

  const activeOrLatestJob = jobs.find((j) => ACTIVE_JOB_STATUSES.has(j.status)) || jobs[0] || null;

  return (
    <section className="page-view space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
            Jobs Queue &amp; Audit Log
          </h1>
          <p className="text-sm text-[#525A65] mt-1">
            Monitor autonomous agent runs, jump into live terminal logs, or inspect generated code diffs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => loadJobs()}
              disabled={isLoadingJobs}
              className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#525A65] ${isLoadingJobs ? 'animate-spin' : ''}`} />
              <span>{isLoadingJobs ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openDiffsExplorer()}
            className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5"
          >
            <FileDiff className="w-3.5 h-3.5 text-[#2C89FC]" />
            <span>Code Diffs Tab</span>
          </button>
          <button
            type="button"
            onClick={() =>
              activeOrLatestJob ? openJobDetail(activeOrLatestJob.id) : navigateTo('job-detail')
            }
            className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-2"
          >
            <Terminal className="w-3.5 h-3.5 text-[#2C89FC]" />
            <span>Live Console</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigateTo('pull-requests')}
          className="forge-card p-4 text-left hover:border-[#2C89FC]/45 transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-[#525A65]">Total PRs Generated</span>
          <div className="text-2xl font-bold text-[#16191C] mt-1 tabular-nums">
            {pullRequests.length}
          </div>
        </button>
        <div className="forge-card p-4">
          <span className="text-xs font-medium text-[#525A65]">Test Pass Rate</span>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{passRate}</div>
        </div>
        <div className="forge-card p-4">
          <span className="text-xs font-medium text-[#525A65]">Avg Cost Per PR</span>
          <div className="text-2xl font-bold text-[#16191C] mt-1 font-mono tabular-nums">
            {avgCost}
          </div>
        </div>
        <div className="forge-card p-4">
          <span className="text-xs font-medium text-[#525A65]">Total Jobs</span>
          <div className="text-2xl font-bold text-[#2C89FC] mt-1 tabular-nums">{jobs.length}</div>
        </div>
      </div>

      {/* Search & Status Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#E5E7EB] text-xs font-medium">
          {['all', 'running', 'testing', 'done', 'failed'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                filterType === type
                  ? 'bg-[#16191C] text-white font-semibold'
                  : 'text-[#525A65] hover:text-[#16191C]'
              }`}
            >
              {type} ({jobs.filter((j) => matchesFilter(j, type)).length})
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search jobs"
            placeholder="Filter #id, repo, task, branch..."
            className="forge-field w-full pl-9 pr-3 py-2 rounded-xl text-xs placeholder-[#6B7280]"
          />
        </div>
      </div>

      {/* Data Table */}
      {!isAuthenticated ? (
        <div className="forge-card p-10 text-center space-y-4">
          <p className="text-xs text-[#525A65]">
            Connect your GitHub account to view and manage your AutoPR jobs.
          </p>
          <button
            type="button"
            onClick={loginWithGitHub}
            className="btn-forge btn-forge-primary px-5 py-2.5 rounded-xl text-xs"
          >
            Connect GitHub Repository
          </button>
        </div>
      ) : (
        <div className="forge-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F7F7] text-[#525A65] uppercase font-mono text-[11px] border-b border-[#E5E7EB]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Job</th>
                  <th className="px-4 py-3 font-semibold">Repository &amp; Task</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Cost</th>
                  <th className="px-4 py-3 font-semibold">Attempts</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-10 text-center font-mono text-[#525A65]">
                      {isLoadingJobs ? 'Loading jobs...' : 'No jobs found for this filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => {
                    const isActive = ACTIVE_JOB_STATUSES.has(job.status);
                    let badgeClass = 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]';
                    if (isActive && job.status !== 'testing') {
                      badgeClass =
                        'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/30 animate-pulse';
                    } else if (job.status === 'testing') {
                      badgeClass = 'bg-amber-50 text-amber-700 border border-amber-200';
                    } else if (job.status === 'done' || job.status === 'pr_opened') {
                      badgeClass = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
                    } else if (job.status === 'failed' || job.status === 'cancelled') {
                      badgeClass = 'bg-red-50 text-red-700 border border-red-200';
                    }

                    const jobCost = getJobCost(job);
                    const costLabel = `$${jobCost.toFixed(4)}`;

                    return (
                      <tr key={job.id} className="hover:bg-[#F7F7F7]/75 transition-colors">
                        <td className="px-4 py-3.5 font-mono font-semibold text-[#16191C] tabular-nums whitespace-nowrap">
                          <div>#{job.id}</div>
                          <div className="text-[10px] font-normal text-[#6B7280] mt-0.5">
                            {formatRelativeTime(job.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 min-w-[240px]">
                          <div className="font-semibold text-[#16191C]">{job.issueTitle}</div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#525A65] mt-1">
                            <span>{job.repoName}</span>
                            {job.branchName && (
                              <span className="inline-flex items-center gap-1 bg-[#F7F7F7] px-2 py-0.5 rounded-full border border-[#E5E7EB] text-[#16191C]">
                                <GitBranch className="w-2.5 h-2.5 text-[#2C89FC]" />
                                <span>{job.branchName}</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold uppercase ${badgeClass}`}
                          >
                            {job.status}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 font-mono font-semibold tabular-nums whitespace-nowrap ${
                            jobCost > 0 ? 'text-[#16191C]' : 'text-[#6B7280]'
                          }`}
                        >
                          {costLabel}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#525A65] tabular-nums whitespace-nowrap">
                          {job.attempts}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isActive && (
                              <button
                                type="button"
                                onClick={() => handleCancelJob(job.id)}
                                disabled={isCancellingJob}
                                className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-[11px] font-medium border border-red-200 disabled:opacity-50 cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                            {job.pullRequestId && (
                              <button
                                type="button"
                                onClick={() => openPullRequestDetail(job.pullRequestId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-[#F7F7F7] text-[#16191C] rounded-lg text-[11px] font-medium border border-[#E5E7EB] cursor-pointer"
                              >
                                <GitPullRequest className="w-3 h-3 text-emerald-600" />
                                <span>PR</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openJobDetail(job.id, 'diff')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                                job.hasDiff
                                  ? 'bg-[#EBF4FF] hover:bg-[#DCEBFF] text-[#2C89FC] border-[#2C89FC]/25'
                                  : 'bg-white hover:bg-[#F7F7F7] text-[#525A65] border-[#E5E7EB]'
                              }`}
                            >
                              <FileDiff className="w-3 h-3" />
                              <span>Diff</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openJobDetail(job.id, 'console')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#16191C] hover:bg-[#272B30] text-white rounded-lg text-[11px] font-medium cursor-pointer"
                            >
                              <span>Console</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
