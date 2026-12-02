import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, FileDiff, GitBranch, RefreshCw, Search } from 'lucide-react';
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
    syncPullRequests,
    openPullRequestDetail,
    openDiffsExplorer,
    isAuthenticated,
    loginWithGitHub,
  } = useApp();
  const [stateFilter, setStateFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const repoNameById = useMemo(
    () => new Map(repositories.map((r) => [r.id, r.name])),
    [repositories]
  );

  const filteredPrs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pullRequests.filter((pr) => {
      if (stateFilter !== 'all' && (pr.status || '').toLowerCase() !== stateFilter) {
        return false;
      }
      if (!q) return true;
      const repoName = (repoNameById.get(pr.repository) || '').toLowerCase();
      return (
        String(pr.pr_number).includes(q) ||
        (pr.title || '').toLowerCase().includes(q) ||
        repoName.includes(q) ||
        (pr.head_branch || '').toLowerCase().includes(q)
      );
    });
  }, [pullRequests, repoNameById, searchQuery, stateFilter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await syncPullRequests();
    setRefreshing(false);
  };

  return (
    <section className="page-view space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              Pull Requests
            </h1>
            <span className="text-xs font-mono bg-[#EBF4FF] text-[#2C89FC] px-2.5 py-0.5 rounded-full font-semibold border border-[#2C89FC]/20 tabular-nums">
              {pullRequests.length} Total
            </span>
          </div>
          <p className="text-sm text-[#525A65] mt-1">
            Review pull requests delivered by AutoPR, jump into their code diffs, or read GitHub review comments.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isAuthenticated && (
            <>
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
                onClick={handleRefresh}
                disabled={refreshing}
                className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#525A65] ${refreshing ? 'animate-spin' : ''}`}
                />
                <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#E5E7EB] text-xs font-medium">
          {['all', 'open', 'closed', 'merged'].map((tab) => {
            const count =
              tab === 'all'
                ? pullRequests.length
                : pullRequests.filter((pr) => (pr.status || '').toLowerCase() === tab).length;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStateFilter(tab)}
                className={`px-3 py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                  stateFilter === tab
                    ? 'bg-[#16191C] text-white font-semibold'
                    : 'text-[#525A65] hover:text-[#16191C]'
                }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search pull requests"
            placeholder="Search PR #, title, repo, branch..."
            className="forge-field w-full pl-9 pr-3 py-2 rounded-xl text-xs placeholder-[#6B7280]"
          />
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="forge-card p-10 text-center space-y-4">
          <p className="text-xs text-[#525A65]">
            Connect your GitHub account to view generated pull requests.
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
                  <th className="px-4 py-3 font-semibold">PR</th>
                  <th className="px-4 py-3 font-semibold">Title &amp; Branch</th>
                  <th className="px-4 py-3 font-semibold">Repository</th>
                  <th className="px-4 py-3 font-semibold">State</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredPrs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-10 text-center font-mono text-[#525A65]">
                      No pull requests found for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredPrs.map((pr) => {
                    const state = (pr.status || 'open').toLowerCase();
                    let badgeClass = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
                    if (state === 'merged') {
                      badgeClass = 'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/25';
                    } else if (state === 'closed') {
                      badgeClass = 'bg-red-50 text-red-700 border border-red-200';
                    }

                    const repoName =
                      repoNameById.get(pr.repository) || `Repository #${pr.repository}`;

                    return (
                      <tr key={pr.id} className="hover:bg-[#F7F7F7]/75 transition-colors">
                        <td className="px-4 py-3.5 font-mono font-semibold text-[#16191C] tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openPullRequestDetail(pr.id)}
                            className="hover:text-[#2C89FC] transition-colors cursor-pointer"
                          >
                            #{pr.pr_number}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 min-w-[220px]">
                          <button
                            type="button"
                            onClick={() => openPullRequestDetail(pr.id)}
                            className="font-semibold text-[#16191C] hover:text-[#2C89FC] text-left transition-colors cursor-pointer"
                          >
                            {pr.title || `Pull Request #${pr.pr_number}`}
                          </button>
                          {(pr.head_branch || pr.base_branch) && (
                            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#525A65] mt-1">
                              <GitBranch className="w-3 h-3 text-[#2C89FC]" />
                              <span>{pr.head_branch || 'branch'}</span>
                              <span>→</span>
                              <span>{pr.base_branch || 'main'}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#16191C] whitespace-nowrap">
                          {repoName}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold uppercase ${badgeClass}`}
                          >
                            {state}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#525A65] whitespace-nowrap">
                          {formatTimestamp(pr.created_at)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {pr.job && (
                              <button
                                type="button"
                                onClick={() => openDiffsExplorer(pr.job)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EBF4FF] hover:bg-[#DCEBFF] text-[#2C89FC] rounded-lg text-[11px] font-medium border border-[#2C89FC]/25 cursor-pointer"
                              >
                                <FileDiff className="w-3 h-3" />
                                <span>Diff</span>
                              </button>
                            )}
                            {pr.url && (
                              <a
                                href={pr.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-[#F7F7F7] text-[#525A65] hover:text-[#16191C] rounded-lg text-[11px] font-mono border border-[#E5E7EB]"
                              >
                                <span>GitHub</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openPullRequestDetail(pr.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#16191C] hover:bg-[#272B30] text-white rounded-lg text-[11px] font-medium cursor-pointer"
                            >
                              <span>Details</span>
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
