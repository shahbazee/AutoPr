import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  FileDiff,
  GitBranch,
  Info,
  MessageSquare,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import DiffViewer from '../components/DiffViewer';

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
    jobDiffsById,
    loadingDiffJobId,
    loadJobDiff,
    openJobDetail,
    navigateTo,
    openPullRequestDetail,
    loadSelectedPrComments,
  } = useApp();

  const [activeTab, setActiveTab] = useState('overview');
  const [copiedTrigger, setCopiedTrigger] = useState(false);

  const repoNameById = new Map(repositories.map((r) => [r.id, r.name]));

  if (!selectedPrId && !selectedPullRequest) {
    return (
      <section className="page-view space-y-6">
        <div className="forge-card p-10 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#16191C]">No Pull Request Selected</h1>
          <p className="text-xs text-[#525A65] max-w-md mx-auto">
            Select a pull request from the Pull Requests list to inspect its code diff, metadata, and review comments.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('pull-requests')}
            className="btn-forge btn-forge-primary px-5 py-2 rounded-xl text-xs"
          >
            Browse Pull Requests
          </button>
        </div>
      </section>
    );
  }

  const pr = selectedPullRequest;
  const prState = (pr?.status || 'open').toLowerCase();
  let badgeClass = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  if (prState === 'merged') {
    badgeClass = 'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/25';
  } else if (prState === 'closed') {
    badgeClass = 'bg-red-50 text-red-700 border border-red-200';
  }

  const repoName = pr
    ? repoNameById.get(pr.repository) || `Repository #${pr.repository}`
    : '—';

  const linkedJobId = pr?.job || null;
  const linkedDiff = linkedJobId ? jobDiffsById[linkedJobId] || '' : '';
  const isDiffLoading = Boolean(linkedJobId && loadingDiffJobId === linkedJobId);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'diff' && linkedJobId && jobDiffsById[linkedJobId] === undefined) {
      loadJobDiff(linkedJobId);
    }
  };

  const copyCommandHint = () => {
    navigator.clipboard.writeText('@autopr please add unit tests for edge cases');
    setCopiedTrigger(true);
    setTimeout(() => setCopiedTrigger(false), 1800);
  };

  return (
    <section className="page-view space-y-6 max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#525A65]">
        <button
          type="button"
          onClick={() => navigateTo('pull-requests')}
          className="hover:text-[#16191C] flex items-center gap-1.5 font-medium cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Pull Requests</span>
        </button>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#16191C] font-mono font-semibold">
          {pr ? `PR #${pr.pr_number}` : `Record #${selectedPrId}`}
        </span>
      </div>

      {/* Header */}
      <div className="forge-card p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-mono font-semibold bg-[#16191C] text-white px-2.5 py-0.5 rounded-full">
                {pr ? `PR #${pr.pr_number}` : `Record #${selectedPrId}`}
              </span>
              {pr && (
                <span
                  className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold uppercase ${badgeClass}`}
                >
                  {prState}
                </span>
              )}
              <span className="text-xs font-mono text-[#525A65]">{repoName}</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              {pr?.title || (pr ? `Pull Request #${pr.pr_number}` : 'Loading Pull Request...')}
            </h1>

            {(pr?.head_branch || pr?.base_branch) && (
              <div className="flex items-center gap-2 text-xs font-mono text-[#525A65] pt-0.5 flex-wrap">
                <GitBranch className="w-3.5 h-3.5 text-[#2C89FC]" />
                <span className="px-2 py-0.5 rounded-md bg-[#F7F7F7] border border-[#E5E7EB] text-[#16191C]">
                  {pr.head_branch || 'feature'}
                </span>
                <span>→</span>
                <span className="px-2 py-0.5 rounded-md bg-[#F7F7F7] border border-[#E5E7EB] text-[#16191C]">
                  {pr.base_branch || 'main'}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedPrId && (
              <button
                type="button"
                onClick={() => openPullRequestDetail(selectedPrId)}
                disabled={selectedPrLoading}
                className="btn-forge btn-forge-secondary min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs gap-1.5 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#525A65] ${selectedPrLoading ? 'animate-spin' : ''}`}
                />
                <span>{selectedPrLoading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            )}
            {linkedJobId && (
              <button
                type="button"
                onClick={() => openJobDetail(linkedJobId, 'console')}
                className="btn-forge btn-forge-secondary min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs gap-1.5"
              >
                <Terminal className="w-3.5 h-3.5 text-[#525A65]" />
                <span>Job #{linkedJobId}</span>
              </button>
            )}
            {pr?.url && (
              <a
                href={pr.url}
                target="_blank"
                rel="noreferrer"
                className="btn-forge btn-forge-primary min-h-[36px] px-4 py-1.5 rounded-xl text-xs gap-1.5"
              >
                <span>Open on GitHub</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* PR Tabs: Overview | Code Diff | Comments */}
      <div
        role="tablist"
        aria-label="Pull request sections"
        className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-[#E5E7EB]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => handleTabChange('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-[#16191C] text-white'
              : 'text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7]'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'diff'}
          onClick={() => handleTabChange('diff')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'diff'
              ? 'bg-[#16191C] text-white'
              : 'text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7]'
          }`}
        >
          <FileDiff className="w-3.5 h-3.5" />
          <span>Code Diff</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'comments'}
          onClick={() => handleTabChange('comments')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'comments'
              ? 'bg-[#16191C] text-white'
              : 'text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Review Comments</span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
              activeTab === 'comments'
                ? 'bg-white/15 text-white'
                : 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]'
            }`}
          >
            {selectedPrComments.length}
          </span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {selectedPrLoading && !pr ? (
            <div className="forge-card p-6 text-xs font-mono text-[#525A65]">
              Loading pull request details...
            </div>
          ) : pr ? (
            <div className="forge-card p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">PR NUMBER</div>
                  <div className="font-semibold text-[#16191C] mt-1 tabular-nums">
                    #{pr.pr_number}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">STATUS</div>
                  <div className="font-semibold text-emerald-700 uppercase mt-1">{pr.status}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">LINKED JOB</div>
                  <div className="mt-1">
                    {linkedJobId ? (
                      <button
                        type="button"
                        onClick={() => openJobDetail(linkedJobId, 'diff')}
                        className="font-semibold text-[#2C89FC] hover:underline cursor-pointer"
                      >
                        #job-{linkedJobId} (view diff)
                      </button>
                    ) : (
                      <span className="text-[#525A65]">—</span>
                    )}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">CREATED AT</div>
                  <div className="font-semibold text-[#16191C] mt-1">
                    {formatTimestamp(pr.created_at)}
                  </div>
                </div>
              </div>

              {pr.body && (
                <div className="space-y-2">
                  <h2 className="text-xs font-semibold text-[#16191C]">Pull Request Summary</h2>
                  <div className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs text-[#16191C] whitespace-pre-wrap leading-relaxed">
                    {pr.body}
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono flex items-center justify-between gap-3">
                <span className="text-[#525A65] shrink-0">GITHUB URL</span>
                <a
                  href={pr.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#2C89FC] hover:underline truncate font-medium"
                >
                  {pr.url}
                </a>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 2: CODE DIFF */}
      {activeTab === 'diff' && (
        <DiffViewer
          diff={linkedDiff}
          isLoading={isDiffLoading}
          emptyTitle="No diff stored for this Pull Request"
          emptyDescription={
            linkedJobId
              ? `Inspect Job #${linkedJobId} in the Live Console or view the full PR directly on GitHub.`
              : 'Open this Pull Request on GitHub to inspect file changes.'
          }
          emptyAction={
            linkedJobId ? (
              <button
                type="button"
                onClick={() => openJobDetail(linkedJobId, 'console')}
                className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Open Job #{linkedJobId} Console</span>
              </button>
            ) : null
          }
        />
      )}

      {/* TAB 3: REVIEW COMMENTS */}
      {activeTab === 'comments' && (
        <div className="forge-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-sm text-[#16191C]">
                GitHub PR Comments ({selectedPrComments.length})
              </h2>
              <p className="text-xs text-[#525A65] mt-0.5">
                Comments mentioning <code className="font-mono text-[#2C89FC]">@autopr</code> automatically launch a follow-up job.
              </p>
            </div>

            <button
              type="button"
              onClick={() => loadSelectedPrComments(selectedPrId)}
              disabled={selectedPrCommentsLoading}
              className="btn-forge btn-forge-secondary min-h-[34px] px-3.5 py-1.5 rounded-xl text-xs gap-1.5 disabled:opacity-50 self-start sm:self-auto"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#525A65] ${
                  selectedPrCommentsLoading ? 'animate-spin' : ''
                }`}
              />
              <span>{selectedPrCommentsLoading ? 'Refreshing...' : 'Refresh Comments'}</span>
            </button>
          </div>

          {/* @autopr trigger helper */}
          <div className="p-3.5 rounded-xl bg-[#EBF4FF]/65 border border-[#2C89FC]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="font-mono text-[#16191C]">
              Example comment: <span className="text-[#2C89FC] font-semibold">@autopr</span> please add unit tests for edge cases
            </div>
            <button
              type="button"
              onClick={copyCommandHint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-xs font-medium text-[#16191C] hover:bg-[#F7F7F7] shrink-0 cursor-pointer self-start sm:self-auto"
            >
              {copiedTrigger ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#525A65]" />
                  <span>Copy Example</span>
                </>
              )}
            </button>
          </div>

          {selectedPrCommentsLoading && selectedPrComments.length === 0 ? (
            <div className="text-xs font-mono text-[#525A65] py-4">Loading comments...</div>
          ) : selectedPrComments.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono text-[#525A65] text-center">
              No comments recorded for this pull request yet.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedPrComments.map((comment) => (
                <div
                  key={comment.id}
                  className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-[#2C89FC] font-semibold">@{comment.author}</span>
                    <span className="text-[11px] text-[#525A65]">
                      {formatTimestamp(comment.created_at)}
                    </span>
                  </div>
                  <p className="text-[#16191C] whitespace-pre-wrap leading-relaxed">
                    {comment.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
