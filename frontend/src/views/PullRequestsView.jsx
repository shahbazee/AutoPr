import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString();
}

export default function PullRequestsView() {
  const {
    pullRequests,
    repositories,
    loadPullRequests,
    openPullRequestDetail,
    isAuthenticated,
    loginWithGitHub,
  } = useApp();
  const [stateFilter, setStateFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const repoNameById = new Map(repositories.map((r) => [r.id, r.name]));

  const filteredPrs =
    stateFilter === 'all'
      ? pullRequests
      : pullRequests.filter((pr) => (pr.status || '').toLowerCase() === stateFilter);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadPullRequests();
    setRefreshing(false);
  };

  return (
    <section className="page-view space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">Pull Requests</h1>
            <span className="text-xs font-mono bg-[#2E0A15] text-[#F43F5E] px-2.5 py-0.5 rounded-full font-bold border border-[#F43F5E]/20">
              {pullRequests.length} Total
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Browse pull requests delivered by AutoPR and inspect linked GitHub review comments.
          </p>
        </div>

        {isAuthenticated && (
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-semibold disabled:opacity-50"
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#1F2432] pb-2 text-xs font-medium">
        {['all', 'open', 'closed', 'merged'].map((tab) => {
          const count =
            tab === 'all'
              ? pullRequests.length
              : pullRequests.filter((pr) => (pr.status || '').toLowerCase() === tab).length;
          return (
            <button
              key={tab}
              onClick={() => setStateFilter(tab)}
              className={`px-3 py-1 rounded capitalize transition-colors ${
                stateFilter === tab
                  ? 'bg-[#161A26] text-white font-bold border border-[#1F2432]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab} ({count})
            </button>
          );
        })}
      </div>

      {!isAuthenticated ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center space-y-4">
          <p className="text-xs text-[#94A3B8]">
            Connect your GitHub account to view generated pull requests.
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
                  <th className="px-4 py-3">PR Number</th>
                  <th className="px-4 py-3">Repository</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2432]">
                {filteredPrs.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-4 py-8 text-center font-mono text-[#94A3B8]">
                      No pull requests found for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredPrs.map((pr) => {
                    const state = (pr.status || 'open').toLowerCase();
                    let badgeClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                    if (state === 'merged') {
                      badgeClass = 'bg-purple-500/10 text-purple-300 border border-purple-500/20';
                    } else if (state === 'closed') {
                      badgeClass = 'bg-red-500/10 text-red-400 border border-red-500/20';
                    }

                    const repoName =
                      repoNameById.get(pr.repository) || `Repository #${pr.repository}`;

                    return (
                      <tr key={pr.id} className="hover:bg-[#11141D]/50 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-white">
                          <button
                            onClick={() => openPullRequestDetail(pr.id)}
                            className="hover:text-[#F43F5E] transition-colors"
                          >
                            #{pr.pr_number}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-200">{repoName}</td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${badgeClass}`}>
                            {state}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#94A3B8]">
                          {formatTimestamp(pr.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {pr.url && (
                              <a
                                href={pr.url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 bg-[#11141D] hover:bg-[#1A1F2E] text-[#94A3B8] hover:text-white rounded text-[11px] font-mono border border-[#1F2432]"
                              >
                                GitHub ↗
                              </a>
                            )}
                            <button
                              onClick={() => openPullRequestDetail(pr.id)}
                              className="px-2.5 py-1 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 text-[#F43F5E] rounded text-[11px] font-mono font-bold border border-[#F43F5E]/30"
                            >
                              Details →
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
