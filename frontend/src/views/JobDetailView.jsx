import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FileDiff,
  GitBranch,
  GitPullRequest,
  Loader2,
  RefreshCw,
  Search,
  Terminal,
  Wallet,
} from 'lucide-react';
import { ACTIVE_JOB_STATUSES, useApp } from '../context/AppContext';
import DiffViewer from '../components/DiffViewer';
import { formatCleanFailureMessage } from '../utils/errorSummary';

function getAttemptOutcome(att, activeJob, activeJobEvents, attempts) {
  const num = Number(att.attempt_number);
  const failRegex = new RegExp(`\\bAttempt\\s+${num}\\s+failed\\b`, 'i');
  if (activeJobEvents.some((ev) => failRegex.test(ev.text || ''))) {
    return 'FAILED';
  }
  if (!att.success) {
    return 'FAILED';
  }

  const maxAttemptSeen = Math.max(
    activeJob?.attemptCount || 0,
    ...attempts.map((a) => Number(a.attempt_number) || 0)
  );
  if (num < maxAttemptSeen) {
    return 'FAILED';
  }

  const startRegex = new RegExp(`Writing code \\(attempt ${num}\\)`, 'i');
  const startIdx = activeJobEvents.findIndex((ev) => startRegex.test(ev.text || ''));
  const trailingEvents = startIdx >= 0 ? activeJobEvents.slice(startIdx) : activeJobEvents;
  if (trailingEvents.some((ev) => (ev.text || '').includes('Tests passed'))) {
    return 'PASSED';
  }

  if (activeJob?.status === 'pr_opened' || activeJob?.status === 'done') {
    return 'PASSED';
  }
  if (activeJob?.status === 'failed') {
    return 'FAILED';
  }
  if (activeJob?.status === 'cancelled') {
    return 'CANCELLED';
  }
  return 'RUNNING';
}

export default function JobDetailView() {
  const {
    isAuthenticated,
    loginWithGitHub,
    activeJob,
    activeJobEvents,
    activeJobDiff,
    activeJobCost,
    pipelineStage,
    pollingActive,
    setPollingActive,
    autoScroll,
    setAutoScroll,
    refreshJobDetail,
    handleCancelJob,
    isCancellingJob,
    jobDetailTab,
    setJobDetailTab,
    openDiffsExplorer,
    openPullRequestDetail,
    pullRequests,
    navigateTo,
    addToast,
  } = useApp();

  const [filterLevel, setFilterLevel] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [isNearBottom, setIsNearBottom] = useState(true);
  const logContainerRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const prevJobIdRef = useRef(activeJob?.id ?? null);

  const checkContainerNearBottom = (el) =>
    el.scrollHeight - el.scrollTop - el.clientHeight <= 100;

  const handleLogScroll = () => {
    const el = logContainerRef.current;
    if (!el) return;
    const near = checkContainerNearBottom(el);
    isNearBottomRef.current = near;
    setIsNearBottom(near);
  };

  const scrollLogsToBottom = () => {
    const el = logContainerRef.current;
    if (!el) return;
    isNearBottomRef.current = true;
    setIsNearBottom(true);
    el.scrollTop = el.scrollHeight;
  };

  useEffect(() => {
    const currentJobId = activeJob?.id ?? null;
    if (prevJobIdRef.current !== currentJobId) {
      prevJobIdRef.current = currentJobId;
      isNearBottomRef.current = true;
    }

    const el = logContainerRef.current;
    if (!el || !autoScroll || !isNearBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [activeJob?.id, activeJobEvents, autoScroll, jobDetailTab]);

  const getFilteredLogs = () => {
    let list = activeJobEvents;
    if (filterLevel === 'git') {
      list = list.filter(
        (l) =>
          l.step === 'cloning' ||
          l.step === 'pushing' ||
          l.step === 'pr_opened' ||
          l.text.includes('GIT') ||
          l.text.includes('Pull request')
      );
    } else if (filterLevel === 'setup') {
      list = list.filter(
        (l) =>
          l.step === 'analyzing' ||
          l.text.toLowerCase().includes('detected stack') ||
          l.text.toLowerCase().includes('dependenc')
      );
    } else if (filterLevel === 'grok') {
      list = list.filter(
        (l) => l.step === 'analyzing' || l.step === 'coding' || l.step === 'retrying'
      );
    } else if (filterLevel === 'test') {
      list = list.filter(
        (l) => l.step === 'testing' || l.text.toLowerCase().includes('test')
      );
    }
    const q = logSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((l) => (l.text || '').toLowerCase().includes(q));
  };

  const copyAllLogs = () => {
    const text = activeJobEvents.map((l) => l.text).join('\n');
    navigator.clipboard.writeText(text);
    addToast('Console logs copied to clipboard!', 'info');
  };

  if (!isAuthenticated) {
    return (
      <section className="page-view space-y-6">
        <div className="forge-card p-10 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#EBF4FF] text-[#2C89FC] flex items-center justify-center mx-auto">
            <Terminal className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#16191C]">Live Execution Console</h1>
          <p className="text-xs text-[#525A65] max-w-md mx-auto leading-relaxed">
            Connect your GitHub account to stream real-time AutoPR worker events, inspect sandbox test logs, and review diffs.
          </p>
          <button
            type="button"
            onClick={loginWithGitHub}
            className="btn-forge btn-forge-primary px-5 py-2.5 rounded-xl text-xs"
          >
            Connect GitHub Repository
          </button>
        </div>
      </section>
    );
  }

  if (!activeJob) {
    return (
      <section className="page-view space-y-6">
        <div className="forge-card p-10 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#F7F7F7] border border-[#E5E7EB] text-[#525A65] flex items-center justify-center mx-auto">
            <Terminal className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#16191C]">No Job Selected</h1>
          <p className="text-xs text-[#525A65] max-w-md mx-auto leading-relaxed">
            Pick an existing job from the Jobs Queue or launch a new task from your Repositories to watch live execution.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('jobs')}
              className="btn-forge btn-forge-secondary px-4 py-2 rounded-xl text-xs"
            >
              View Jobs Queue
            </button>
            <button
              type="button"
              onClick={() => navigateTo('repos')}
              className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs"
            >
              Browse Repositories
            </button>
          </div>
        </div>
      </section>
    );
  }

  const isActive = ACTIVE_JOB_STATUSES.has(activeJob.status);
  const totalCostNum = Number.parseFloat(activeJobCost?.total_cost || '0') || 0;
  const maxCostNum = Number.parseFloat(activeJob.maxCost || '1') || 1;
  const budgetPercent = Math.min(100, (totalCostNum / maxCostNum) * 100);
  const formattedCost = `$${totalCostNum.toFixed(4)}`;
  const statusLabel = activeJob.status.toUpperCase();
  const linkedPr =
    pullRequests.find(
      (pr) => pr.id === activeJob.pullRequestId || pr.job === activeJob.id
    ) || null;
  const diffAvailable = Boolean((activeJobDiff || '').trim());

  const diffLineCount = diffAvailable
    ? activeJobDiff
        .split('\n')
        .filter((l) => (l.startsWith('+') && !l.startsWith('+++')) || (l.startsWith('-') && !l.startsWith('---')))
        .length
    : 0;

  return (
    <section className="page-view space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-3 text-xs text-[#525A65]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('jobs')}
            className="hover:text-[#16191C] flex items-center gap-1.5 font-medium cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Jobs Queue</span>
          </button>
          <span className="text-[#D1D5DB]">/</span>
          <span className="text-[#16191C] font-mono font-semibold">#job-{activeJob.id}</span>
        </div>

        <button
          type="button"
          onClick={() => openDiffsExplorer(activeJob.id)}
          className="text-xs font-medium text-[#2C89FC] hover:underline flex items-center gap-1 cursor-pointer"
        >
          <span>Open in Diffs Explorer</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Header Card */}
      <div className="forge-card p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-mono font-semibold text-white bg-[#16191C] px-2.5 py-0.5 rounded-full">
                #job-{activeJob.id}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full border ${
                  isActive
                    ? 'bg-[#EBF4FF] text-[#2C89FC] border-[#2C89FC]/25'
                    : activeJob.status === 'failed' || activeJob.status === 'cancelled'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive
                      ? 'bg-[#2C89FC] animate-pulse'
                      : activeJob.status === 'failed' || activeJob.status === 'cancelled'
                        ? 'bg-red-500'
                        : 'bg-emerald-500'
                  }`}
                ></span>
                <span>{`${statusLabel} • ATTEMPT ${activeJob.attempts}`}</span>
              </span>
              {activeJob.runtimeProfile && (
                <span className="inline-flex items-center text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#EEF0FF] text-[#004AC6] border border-[#004AC6]/20">
                  {`STACK: ${activeJob.runtimeProfile.toUpperCase()}`}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              {activeJob.issueTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#525A65]">
              <span>
                Repo: <strong className="text-[#16191C]">{activeJob.repoName}</strong>
              </span>
              <span className="inline-flex items-center gap-1 text-[#16191C] bg-[#F7F7F7] px-2.5 py-0.5 rounded-full border border-[#E5E7EB]">
                <GitBranch className="w-3 h-3 text-[#2C89FC]" />
                <span>{activeJob.branchName || 'pending'}</span>
              </span>
              <span className="text-[#16191C] font-semibold tabular-nums">
                Cost: {formattedCost}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isActive && (
              <button
                type="button"
                onClick={() => setPollingActive((prev) => !prev)}
                className="btn-forge btn-forge-secondary min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-mono gap-1.5"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    pollingActive ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                ></span>
                <span>{pollingActive ? 'Pause Poll' : 'Resume Poll'}</span>
              </button>
            )}

            {isActive && (
              <button
                type="button"
                onClick={() => handleCancelJob(activeJob.id)}
                disabled={isCancellingJob}
                className="btn-forge min-h-[36px] px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs disabled:opacity-50"
              >
                {isCancellingJob ? 'Cancelling...' : 'Cancel Job'}
              </button>
            )}

            <button
              type="button"
              onClick={refreshJobDetail}
              className="btn-forge btn-forge-secondary min-h-[36px] px-3 py-1.5 rounded-xl text-xs gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#525A65]" />
              <span>Refresh</span>
            </button>

            {linkedPr ? (
              <button
                type="button"
                onClick={() => openPullRequestDetail(linkedPr.id)}
                className="btn-forge btn-forge-primary min-h-[36px] px-4 py-1.5 rounded-xl text-xs gap-1.5"
              >
                <GitPullRequest className="w-3.5 h-3.5 text-[#2C89FC]" />
                <span>View PR #{linkedPr.pr_number}</span>
              </button>
            ) : (
              (activeJob.status === 'pr_opened' || activeJob.status === 'done') && (
                <button
                  type="button"
                  onClick={() => navigateTo('pull-requests')}
                  className="btn-forge btn-forge-primary min-h-[36px] px-4 py-1.5 rounded-xl text-xs gap-1.5"
                >
                  <GitPullRequest className="w-3.5 h-3.5 text-[#2C89FC]" />
                  <span>Pull Requests</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* 6-STAGE PIPELINE TRACKER */}
        <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#16191C]">Execution Pipeline</span>
            <span className="font-mono font-semibold text-[#2C89FC]">
              {activeJob.status === 'pr_opened' || activeJob.status === 'done'
                ? 'Completed'
                : activeJob.status === 'failed'
                  ? `Failed at Stage ${pipelineStage}`
                  : activeJob.status === 'cancelled'
                    ? `Cancelled at Stage ${pipelineStage}`
                    : `Stage ${pipelineStage}: ${statusLabel}`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { num: 1, tag: '01', title: 'Repo Cloned', doneText: 'Cloned' },
              { num: 2, tag: '02', title: 'Retrieve Files', doneText: 'Indexed' },
              {
                num: 3,
                tag: '03',
                title: 'Code Patch',
                doneText: `${activeJobCost?.output_tokens || 0} tok`,
              },
              { num: 4, tag: '04', title: 'Docker Tests', doneText: 'Tested' },
              { num: 5, tag: '05', title: 'Git Push', doneText: 'Pushed' },
              {
                num: 6,
                tag: '06',
                title: 'Deliver PR',
                doneText: activeJob.status === 'pr_opened' ? 'PR Opened' : 'Done',
              },
            ].map((stage) => {
              const isCurrent = isActive && pipelineStage === stage.num;
              const isPassed =
                pipelineStage > stage.num ||
                (pipelineStage === stage.num &&
                  (activeJob.status === 'pr_opened' || activeJob.status === 'done'));
              const isErrorHere =
                (activeJob.status === 'failed' || activeJob.status === 'cancelled') &&
                pipelineStage === stage.num;

              let cardClass = 'bg-[#F7F7F7] border-[#E5E7EB] opacity-75';
              if (isCurrent) cardClass = 'border-[#2C89FC] bg-[#EBF4FF]';
              else if (isErrorHere) cardClass = 'border-red-300 bg-red-50';
              else if (isPassed) cardClass = 'bg-white border-[#E5E7EB]';

              return (
                <div
                  key={stage.num}
                  className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-1 ${cardClass}`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={isCurrent ? 'text-[#2C89FC] font-semibold' : 'text-[#525A65]'}>
                      {stage.tag}
                    </span>
                    {isCurrent ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#2C89FC] animate-spin" />
                    ) : isPassed ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2.5} />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D1D5DB]"></span>
                    )}
                  </div>
                  <div className="font-semibold text-[#16191C]">{stage.title}</div>
                  <div
                    className={`text-[11px] font-mono ${
                      isErrorHere
                        ? 'text-red-600'
                        : isCurrent
                          ? 'text-[#2C89FC]'
                          : isPassed
                            ? 'text-emerald-700'
                            : 'text-[#6B7280]'
                    }`}
                  >
                    {isCurrent
                      ? 'Running...'
                      : isErrorHere
                        ? statusLabel
                        : isPassed
                          ? stage.doneText
                          : 'Pending'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* DEDICATED WORKSPACE TABS: LIVE CONSOLE | CODE DIFF | COST & ATTEMPTS */}
      <div
        role="tablist"
        aria-label="Job detail sections"
        className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-[#E5E7EB]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={jobDetailTab === 'console'}
          onClick={() => setJobDetailTab('console')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            jobDetailTab === 'console'
              ? 'bg-[#16191C] text-white'
              : 'text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Live Console</span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
              jobDetailTab === 'console'
                ? 'bg-white/15 text-white'
                : 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]'
            }`}
          >
            {activeJobEvents.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={jobDetailTab === 'diff'}
          onClick={() => setJobDetailTab('diff')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            jobDetailTab === 'diff'
              ? 'bg-[#16191C] text-white'
              : 'text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7]'
          }`}
        >
          <FileDiff className="w-3.5 h-3.5" />
          <span>Code Diff</span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
              jobDetailTab === 'diff'
                ? 'bg-[#2C89FC] text-white'
                : diffAvailable
                  ? 'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/25'
                  : 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]'
            }`}
          >
            {diffAvailable ? `${diffLineCount} Δ` : 'Empty'}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={jobDetailTab === 'cost'}
          onClick={() => setJobDetailTab('cost')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            jobDetailTab === 'cost'
              ? 'bg-[#16191C] text-white'
              : 'text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7]'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>Cost &amp; Attempts</span>
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
              jobDetailTab === 'cost'
                ? 'bg-white/15 text-white'
                : 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]'
            }`}
          >
            {formattedCost}
          </span>
        </button>
      </div>

      {/* TAB 1: LIVE CONSOLE */}
      {jobDetailTab === 'console' && (
        <div className="bg-[#16191C] rounded-2xl border border-[#272B30] overflow-hidden flex flex-col">
          <div className="bg-[#1E2226] px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#2A2F36]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-mono font-semibold text-white flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isActive ? 'bg-emerald-400 animate-pulse' : 'bg-[#6B7280]'
                  }`}
                ></span>
                <span>autopr-worker://job-{activeJob.id}</span>
              </span>

              <div className="flex items-center gap-1 text-[11px] font-mono">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'setup', label: 'Setup' },
                  { key: 'git', label: 'Git' },
                  { key: 'grok', label: 'LLM' },
                  { key: 'test', label: 'Tests' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilterLevel(f.key)}
                    className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      filterLevel === f.key
                        ? 'bg-[#2C89FC] text-white font-semibold'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <div className="relative">
                <Search className="w-3 h-3 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  aria-label="Filter console logs"
                  placeholder="Search logs..."
                  className="pl-7 pr-2.5 py-1 rounded-lg bg-[#16191C] border border-[#2A2F36] text-[11px] text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2C89FC] w-40"
                />
              </div>

              <label className="flex items-center gap-1.5 cursor-pointer text-[#D1D5DB] select-none text-[11px]">
                <input
                  type="checkbox"
                  checked={autoScroll}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoScroll(checked);
                    if (checked) scrollLogsToBottom();
                  }}
                  className="rounded border-[#4B5563] accent-[#2C89FC]"
                />
                <span>Auto-scroll</span>
              </label>

              <button
                type="button"
                onClick={copyAllLogs}
                className="inline-flex items-center gap-1 text-[#D1D5DB] hover:text-white text-[11px] cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <div
            ref={logContainerRef}
            data-lenis-prevent
            onScroll={handleLogScroll}
            className="forge-dark-scroll p-4 bg-[#16191C] font-mono text-xs text-[#D1D5DB] h-[460px] overflow-y-auto space-y-1.5 leading-relaxed"
          >
            {getFilteredLogs().length === 0 ? (
              <div className="text-[#9CA3AF]">
                {activeJobEvents.length === 0
                  ? 'Waiting for job events...'
                  : 'No log lines match your current filter.'}
              </div>
            ) : (
              getFilteredLogs().map((item) => {
                let colorClass = 'text-[#D1D5DB]';
                if (item.level === 'error' || item.step === 'failed') {
                  colorClass = 'text-red-400';
                } else if (item.level === 'warning' || item.step === 'retrying') {
                  colorClass = 'text-amber-300';
                } else if (item.step === 'pr_opened' || item.text.includes('passed')) {
                  colorClass = 'text-emerald-300 font-semibold';
                } else if (item.step === 'testing' || item.step === 'coding') {
                  colorClass = 'text-amber-200';
                } else if (item.step === 'cloning' || item.step === 'pushing') {
                  colorClass = 'text-sky-300';
                } else if (item.step === 'analyzing') {
                  colorClass = 'text-[#60A5FA]';
                }

                return (
                  <div
                    key={item.id}
                    className={`${colorClass} whitespace-pre-wrap break-words`}
                  >
                    {item.text}
                  </div>
                );
              })
            )}
            {activeJob.errorMessage && (
              <div className="mt-3 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-red-300">
                  Failure Reason
                </div>
                <div className="whitespace-pre-wrap break-words leading-relaxed">
                  {formatCleanFailureMessage(activeJob.errorMessage)}
                </div>
              </div>
            )}
          </div>

          <div className="px-4 py-2.5 bg-[#1E2226] border-t border-[#2A2F36] text-[11px] font-mono text-[#9CA3AF] flex flex-wrap items-center justify-between gap-2">
            <span>
              Status: {statusLabel} • {activeJobEvents.length} events
            </span>
            <div className="flex items-center gap-3">
              {diffAvailable && (
                <button
                  type="button"
                  onClick={() => setJobDetailTab('diff')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2C89FC] text-white font-semibold hover:bg-[#1A73E8] transition-colors cursor-pointer"
                >
                  <FileDiff className="w-3 h-3" />
                  <span>Inspect Code Diff</span>
                </button>
              )}
              <button
                type="button"
                onClick={scrollLogsToBottom}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer ${
                  !isNearBottom
                    ? 'bg-[#2C89FC]/20 text-[#93C5FD] border-[#2C89FC]/40 hover:bg-[#2C89FC]/30 font-semibold'
                    : 'bg-[#16191C] text-[#D1D5DB] border-[#2A2F36] hover:text-white'
                }`}
              >
                <ArrowDown className="w-3 h-3" />
                <span>Bottom</span>
              </button>
              <span className="text-emerald-300">
                {isActive ? 'Polling Active' : 'Finished'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEDICATED CODE DIFF TAB */}
      {jobDetailTab === 'diff' && (
        <div className="space-y-4">
          <DiffViewer
            diff={activeJobDiff}
            emptyAction={
              <button
                type="button"
                onClick={() => setJobDetailTab('console')}
                className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>View Live Console Logs</span>
              </button>
            }
          />
        </div>
      )}

      {/* TAB 3: COST, TOKENS & PR FEEDBACK */}
      {jobDetailTab === 'cost' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 forge-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-base text-[#16191C]">LLM Inference &amp; Cost</h2>
                <p className="text-xs text-[#525A65] mt-0.5">
                  Token utilization and per-attempt cost breakdown for Job #{activeJob.id}.
                </p>
              </div>
              <span className="text-xl font-mono font-bold text-[#2C89FC] tabular-nums">
                {formattedCost}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                <div className="text-[#525A65] text-[10px]">PROMPT TOKENS</div>
                <div className="font-semibold text-[#16191C] text-sm mt-1 tabular-nums">
                  {(activeJobCost?.input_tokens || 0).toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                <div className="text-[#525A65] text-[10px]">COMPLETION TOKENS</div>
                <div className="font-semibold text-[#16191C] text-sm mt-1 tabular-nums">
                  {(activeJobCost?.output_tokens || 0).toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                <div className="text-[#525A65] text-[10px]">ATTEMPTS USED</div>
                <div className="font-semibold text-[#16191C] text-sm mt-1 tabular-nums">
                  {activeJob.attempts}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-[#525A65] tabular-nums">
                <span>Budget Cap: {budgetPercent.toFixed(1)}%</span>
                <span>${maxCostNum.toFixed(2)} Max Limit</span>
              </div>
              <div className="w-full bg-[#F7F7F7] border border-[#E5E7EB] h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#2C89FC] h-full rounded-full transition-all"
                  style={{ width: `${budgetPercent}%` }}
                ></div>
              </div>
            </div>

            {Array.isArray(activeJobCost?.attempts) && activeJobCost.attempts.length > 0 ? (
              <div className="pt-4 border-t border-[#E5E7EB] space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#16191C]">
                  <span>Per-Attempt Cost Breakdown</span>
                  <span className="font-mono text-[#525A65]">
                    {activeJobCost.attempts.length} LLM Call
                    {activeJobCost.attempts.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="space-y-2">
                  {activeJobCost.attempts.map((att, idx) => {
                    const outcome = getAttemptOutcome(
                      att,
                      activeJob,
                      activeJobEvents,
                      activeJobCost.attempts
                    );
                    let outcomeBadgeClass =
                      'bg-amber-50 text-amber-700 border border-amber-200';
                    if (outcome === 'PASSED') {
                      outcomeBadgeClass =
                        'bg-emerald-50 text-emerald-700 border border-emerald-200';
                    } else if (outcome === 'FAILED') {
                      outcomeBadgeClass = 'bg-red-50 text-red-700 border border-red-200';
                    }

                    return (
                      <div
                        key={`${att.attempt_number}-${idx}`}
                        className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] flex items-center justify-between text-xs font-mono"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-[#16191C] font-semibold">
                            Attempt #{att.attempt_number}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${outcomeBadgeClass}`}
                          >
                            {outcome}
                          </span>
                        </div>
                        <span className="text-[#16191C] font-semibold tabular-nums">
                          ${Number.parseFloat(att.cost || 0).toFixed(6)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono text-[#525A65]">
                No LLM call records logged for this job yet.
              </div>
            )}
          </div>

          <div className="lg:col-span-5 forge-card p-6 space-y-4 h-fit">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#16191C] flex items-center gap-2">
                <GitPullRequest className="w-4 h-4 text-[#2C89FC]" />
                <span>PR Review Feedback Loop</span>
              </span>
              <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                Webhook Ready
              </span>
            </div>

            <p className="text-xs text-[#525A65] leading-relaxed">
              Mention{' '}
              <code className="font-mono text-[#16191C] bg-[#F7F7F7] px-1.5 py-0.5 rounded border border-[#E5E7EB]">
                @autopr
              </code>{' '}
              in any GitHub review comment on the generated Pull Request to automatically enqueue a follow-up patch job.
            </p>

            <div className="space-y-2 pt-1">
              {linkedPr && (
                <button
                  type="button"
                  onClick={() => openPullRequestDetail(linkedPr.id)}
                  className="btn-forge btn-forge-primary w-full py-2.5 rounded-xl text-xs gap-1.5"
                >
                  <span>Inspect PR #{linkedPr.pr_number} &amp; Comments</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateTo('pull-requests')}
                className="btn-forge btn-forge-secondary w-full py-2.5 rounded-xl text-xs gap-1.5"
              >
                <span>Browse All Pull Requests</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
