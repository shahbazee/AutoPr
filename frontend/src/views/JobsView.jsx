import React, { useState } from 'react';
import { ACTIVE_JOB_STATUSES, useApp } from '../context/AppContext';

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
    handleCancelJob,
    isCancellingJob,
    navigateTo,
  } = useApp();
  const [filterType, setFilterType] = useState('all');

  const matchesFilter = (job, type) => {
    if (type === 'all') return true;
    if (type === 'running') {
      return ['queued', 'cloning', 'analyzing', 'coding', 'retrying', 'pushing'].includes(job.status);
    }
    if (type === 'testing') return job.status === 'testing';
    if (type === 'done') return job.status === 'done' || job.status === 'pr_opened';
    if (type === 'failed') return job.status === 'failed' || job.status === 'cancelled';
    return job.status === type;
  };

  const filteredJobs = jobs.filter((j) => matchesFilter(j, filterType));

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
  const avgCost = jobs.length > 0 && usageRecords.length > 0
    ? `$${(totalCharged / Math.max(usageRecords.length, 1)).toFixed(4)}`
    : '$0.0000';

  const activeOrLatestJob = jobs.find((j) => ACTIVE_JOB_STATUSES.has(j.status)) || jobs[0] || null;

  return (
    <section className="page-view space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">Jobs Queue & Audit Log</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Track all active agent runs, sandbox test iterations, and PR delivery outcomes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated && (
            <button
              onClick={() => loadJobs()}
              disabled={isLoadingJobs}
              className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {isLoadingJobs ? 'Refreshing...' : 'Refresh'}
            </button>
          )}
          <button
            onClick={() => (activeOrLatestJob ? openJobDetail(activeOrLatestJob.id) : navigateTo('job-detail'))}
            className="btn-saas px-3.5 py-1.5 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 text-[#F43F5E] border border-[#F43F5E]/30 rounded-lg text-xs font-bold gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-[#F43F5E] animate-pulse"></span>
            <span>View Active Runner Console</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-card p-4 rounded-xl border border-[#1F2432]">
          <span className="text-[11px] font-mono text-[#94A3B8] uppercase">Total PRs Generated</span>
          <div className="text-2xl font-bold text-white mt-1 font-['Plus_Jakarta_Sans']">{pullRequests.length}</div>
        </div>
        <div className="glass-card p-4 rounded-xl border border-[#1F2432]">
          <span className="text-[11px] font-mono text-[#94A3B8] uppercase">Test Pass Rate</span>
          <div className="text-2xl font-bold text-emerald-400 mt-1 font-['Plus_Jakarta_Sans']">{passRate}</div>
        </div>
        <div className="glass-card p-4 rounded-xl border border-[#1F2432]">
          <span className="text-[11px] font-mono text-[#94A3B8] uppercase">Avg Cost Per PR</span>
          <div className="text-2xl font-bold text-white mt-1 font-['Plus_Jakarta_Sans']">{avgCost}</div>
        </div>
        <div className="glass-card p-4 rounded-xl border border-[#1F2432]">
          <span className="text-[11px] font-mono text-[#94A3B8] uppercase">Total Jobs</span>
          <div className="text-2xl font-bold text-amber-400 mt-1 font-['Plus_Jakarta_Sans']">{jobs.length}</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#1F2432] pb-2 text-xs font-medium">
        {['all', 'running', 'testing', 'done', 'failed'].map((type) => (
          <button
            key={type}
            onClick={() => setFilterType(type)}
            className={`px-3 py-1 rounded capitalize transition-colors ${
              filterType === type
                ? 'bg-[#161A26] text-white font-bold border border-[#1F2432]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            {type} ({jobs.filter((j) => matchesFilter(j, type)).length})
          </button>
        ))}
      </div>

      {/* Data Table */}
      {!isAuthenticated ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center space-y-4">
          <p className="text-xs text-[#94A3B8]">
            Connect your GitHub account to view and manage your AutoPR jobs.
          </p>
          <button
            onClick={loginWithGitHub}
            className="btn-saas px-5 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Connect GitHub Repository
          </button>
        </div>
      ) : (
        <div className="glass-card rounded-xl border border-[#1F2432] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead className="bg-[#11141D] text-[#94A3B8] uppercase font-mono text-[10px] border-b border-[#1F2432]">
                <tr>
                  <th className="px-4 py-3">Job ID</th>
                  <th className="px-4 py-3">Repository & Task</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Cost / Cap ($)</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2432]">
                {filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-8 text-center font-mono text-[#94A3B8]">
                      {isLoadingJobs ? 'Loading jobs...' : 'No jobs found for this filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => {
                    const isActive = ACTIVE_JOB_STATUSES.has(job.status);
                    let badgeClass = 'bg-[#161A26] text-[#94A3B8]';
                    if (isActive && job.status !== 'testing') {
                      badgeClass = 'bg-[#F43F5E]/10 text-[#F43F5E] border border-[#F43F5E]/20 animate-pulse';
                    } else if (job.status === 'testing') {
                      badgeClass = 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
                    } else if (job.status === 'done' || job.status === 'pr_opened') {
                      badgeClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                    } else if (job.status === 'failed' || job.status === 'cancelled') {
                      badgeClass = 'bg-red-500/10 text-red-400 border border-red-500/20';
                    }

                    const recordedCost = usageByJobId.get(job.id);
                    const costLabel =
                      recordedCost !== undefined
                        ? `$${recordedCost.toFixed(4)}`
                        : `$${Number.parseFloat(job.maxCost || 1).toFixed(2)} cap`;

                    return (
                      <tr key={job.id} className="hover:bg-[#11141D]/50 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-white">#{job.id}</td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-white font-['Plus_Jakarta_Sans']">{job.issueTitle}</div>
                          <div className="text-[11px] font-mono text-[#94A3B8]">{job.repoName}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${badgeClass}`}>
                            {job.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#94A3B8]">openai/gpt-oss-120b</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-200">{costLabel}</td>
                        <td className="px-4 py-3 font-mono text-[#94A3B8]">{job.attempts}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {isActive && (
                              <button
                                onClick={() => handleCancelJob(job.id)}
                                disabled={isCancellingJob}
                                className="px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded text-[11px] font-mono border border-red-500/30 disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            )}
                            <button
                              onClick={() => openJobDetail(job.id)}
                              className="px-2.5 py-1 bg-[#11141D] hover:bg-[#1A1F2E] text-white rounded text-[11px] font-mono border border-[#1F2432]"
                            >
                              Console →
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
