import React from 'react';
import { useApp } from '../context/AppContext';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString();
}

export default function PullRequestDetailView() {
  const {
    selectedPrId,
    selectedPullRequest,
    selectedPrLoading,
    selectedPrComments,
    selectedPrCommentsLoading,
    repositories,
    navigateTo,
    openPullRequestDetail,
    loadSelectedPrComments,
  } = useApp();

  const repoNameById = new Map(repositories.map((r) => [r.id, r.name]));

  if (!selectedPrId && !selectedPullRequest) {
    return (
      <section className="page-view space-y-6">
        <div className="glass-card p-8 rounded-2xl border border-[#1F2432] text-center space-y-4">
          <h1 className="text-xl font-bold text-white font-['Plus_Jakarta_Sans']">No Pull Request Selected</h1>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Select a pull request from the Pull Requests list to inspect its metadata and comments.
          </p>
          <button
            onClick={() => navigateTo('pull-requests')}
            className="btn-saas px-4 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Browse Pull Requests
          </button>
        </div>
      </section>
    );
  }

  const pr = selectedPullRequest;
  const prState = (pr?.status || 'open').toLowerCase();
  let badgeClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
  if (prState === 'merged') {
    badgeClass = 'bg-purple-500/10 text-purple-300 border border-purple-500/20';
  } else if (prState === 'closed') {
    badgeClass = 'bg-red-500/10 text-red-400 border border-red-500/20';
  }

  const repoName = pr
    ? repoNameById.get(pr.repository) || `Repository #${pr.repository}`
    : '—';

  return (
    <section className="page-view space-y-6 max-w-4xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
        <button onClick={() => navigateTo('pull-requests')} className="hover:text-white flex items-center gap-1">
          <span>← Back to Pull Requests</span>
        </button>
        <span>/</span>
        <span className="text-white font-mono">
          {pr ? `PR #${pr.pr_number}` : `Record #${selectedPrId}`}
        </span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">
              {pr ? `Pull Request #${pr.pr_number}` : 'Loading Pull Request...'}
            </h1>
            {pr && (
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${badgeClass}`}>
                {prState}
              </span>
            )}
          </div>
          <p className="text-xs font-mono text-[#94A3B8] mt-1">
            Repository: <strong className="text-slate-200">{repoName}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedPrId && (
            <button
              onClick={() => openPullRequestDetail(selectedPrId)}
              disabled={selectedPrLoading}
              className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {selectedPrLoading ? 'Refreshing...' : 'Refresh Details'}
            </button>
          )}
          {pr?.url && (
            <a
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              className="btn-saas px-4 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold gap-2 shadow-sm"
            >
              <span>Open on GitHub ↗</span>
            </a>
          )}
        </div>
      </div>

      {/* Metadata Card */}
      {selectedPrLoading && !pr ? (
        <div className="glass-card p-6 rounded-2xl border border-[#1F2432] text-xs font-mono text-[#94A3B8]">
          Loading pull request details...
        </div>
      ) : pr ? (
        <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-4">
          <h2 className="text-xs font-mono font-bold text-[#94A3B8] uppercase">
            Pull Request Metadata
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">PR NUMBER</div>
              <div className="font-bold text-white mt-1">#{pr.pr_number}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">STATUS</div>
              <div className="font-bold text-emerald-400 uppercase mt-1">{pr.status}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">REPOSITORY</div>
              <div className="font-bold text-slate-200 mt-1 truncate">{repoName}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">CREATED AT</div>
              <div className="font-bold text-slate-200 mt-1">{formatTimestamp(pr.created_at)}</div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432] text-xs font-mono flex items-center justify-between gap-3">
            <span className="text-[#94A3B8] shrink-0">GITHUB URL</span>
            <a
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              className="text-[#F43F5E] hover:underline truncate"
            >
              {pr.url}
            </a>
          </div>
        </div>
      ) : null}

      {/* PR Comments Card */}
      <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">
              Pull Request Comments
            </h2>
            <span className="text-xs font-mono bg-[#161A26] text-[#94A3B8] px-2 py-0.5 rounded-full border border-[#1F2432]">
              {selectedPrComments.length}
            </span>
          </div>

          <button
            onClick={() => loadSelectedPrComments(selectedPrId)}
            disabled={selectedPrCommentsLoading}
            className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-[#F43F5E] border border-[#F43F5E]/30 rounded-lg text-xs font-bold gap-2 disabled:opacity-50"
          >
            <svg className={`w-3.5 h-3.5 ${selectedPrCommentsLoading ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            <span>{selectedPrCommentsLoading ? 'Refreshing...' : 'Refresh Comments'}</span>
          </button>
        </div>

        {selectedPrCommentsLoading && selectedPrComments.length === 0 ? (
          <div className="text-xs font-mono text-[#94A3B8] py-4">
            Loading comments...
          </div>
        ) : selectedPrComments.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0A0C11] border border-[#1F2432] text-xs font-mono text-[#94A3B8]">
            No comments recorded for this pull request yet.
          </div>
        ) : (
          <div className="space-y-3">
            {selectedPrComments.map((comment) => (
              <div
                key={comment.id}
                className="p-4 rounded-xl bg-[#0A0C11] border border-[#1F2432] space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="text-[#F43F5E] font-bold">@{comment.author}</span>
                  <span className="text-[11px] text-[#94A3B8]">
                    {formatTimestamp(comment.created_at)}
                  </span>
                </div>
                <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {comment.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
