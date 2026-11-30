import React, { useState, useRef, useEffect } from 'react';
import { ACTIVE_JOB_STATUSES, useApp } from '../context/AppContext';
import DiffViewer from '../components/DiffViewer';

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
    navigateTo,
    addToast,
  } = useApp();

  const [filterLevel, setFilterLevel] = useState('all');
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
  }, [activeJob?.id, activeJobEvents, autoScroll]);

  const getFilteredLogs = () => {
    if (filterLevel === 'all') return activeJobEvents;
    if (filterLevel === 'git') {
      return activeJobEvents.filter(
        (l) =>
          l.step === 'cloning' ||
          l.step === 'pushing' ||
          l.step === 'pr_opened' ||
          l.text.includes('GIT') ||
          l.text.includes('Pull request')
      );
    }
    if (filterLevel === 'grok') {
      return activeJobEvents.filter(
        (l) => l.step === 'analyzing' || l.step === 'coding' || l.step === 'retrying'
      );
    }
    if (filterLevel === 'test') {
      return activeJobEvents.filter(
        (l) => l.step === 'testing' || l.text.toLowerCase().includes('test')
      );
    }
    return activeJobEvents;
  };

  const copyAllLogs = () => {
    const text = activeJobEvents.map((l) => l.text).join('\n');
    navigator.clipboard.writeText(text);
    addToast('Console logs copied to clipboard!', 'info');
  };

  if (!isAuthenticated) {
    return (
      <section className="page-view space-y-6">
        <div className="glass-card p-8 rounded-2xl border border-[#1F2432] text-center space-y-4">
          <h1 className="text-xl font-bold text-white font-['Plus_Jakarta_Sans']">Live Execution Console</h1>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Connect your GitHub account to inspect real-time AutoPR jobs, sandbox test logs, and generated diffs.
          </p>
          <button
            onClick={loginWithGitHub}
            className="btn-saas px-5 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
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
        <div className="glass-card p-8 rounded-2xl border border-[#1F2432] text-center space-y-4">
          <h1 className="text-xl font-bold text-white font-['Plus_Jakarta_Sans']">No Job Selected</h1>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Select an existing job from the Jobs Queue or dispatch a new task from your Repositories.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => navigateTo('jobs')}
              className="btn-saas px-4 py-2 bg-[#11141D] hover:bg-[#1A1F2E] text-white border border-[#1F2432] rounded-lg text-xs font-semibold"
            >
              View Jobs Queue
            </button>
            <button
              onClick={() => navigateTo('repos')}
              className="btn-saas px-4 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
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

  return (
    <section className="page-view space-y-6">
      {/* Live Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-[#94A3B8] bg-[#11141D] px-2 py-0.5 rounded border border-[#1F2432]">
              #job-{activeJob.id}
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                isActive
                  ? 'bg-[#F43F5E] animate-pulse'
                  : activeJob.status === 'failed' || activeJob.status === 'cancelled'
                  ? 'bg-red-500'
                  : 'bg-emerald-500'
              }`}
            ></span>
            <span className="text-xs font-mono text-[#F43F5E] font-bold">
              {`${statusLabel} • ATTEMPT ${activeJob.attempts}`}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white mt-1 font-['Plus_Jakarta_Sans']">
            {activeJob.issueTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#94A3B8] mt-1">
            <span>Repo: <strong className="text-white">{activeJob.repoName}</strong></span>
            <span>
              Branch:{' '}
              <span className="text-slate-300 bg-[#11141D] px-1.5 py-0.5 rounded border border-[#1F2432]">
                {activeJob.branchName || 'pending'}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isActive && (
            <button
              onClick={() => setPollingActive((prev) => !prev)}
              className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-mono gap-1.5"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${pollingActive ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
              <span>{pollingActive ? 'Pause Polling' : 'Resume Polling'}</span>
            </button>
          )}

          {isActive && (
            <button
              onClick={() => handleCancelJob(activeJob.id)}
              disabled={isCancellingJob}
              className="btn-saas px-3.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {isCancellingJob ? 'Cancelling...' : 'Cancel Job'}
            </button>
          )}

          {(activeJob.status === 'pr_opened' || activeJob.status === 'done') && (
            <button
              onClick={() => navigateTo('pull-requests')}
              className="btn-saas px-4 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold gap-2 shadow-sm"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 7h3a5 5 0 0 1 5 5 5 5 0 0 1-5 5h-3m-6 0H6a5 5 0 0 1-5-5 5 5 0 0 1 5-5h3"></path>
                <line x1="8" y1="12" x2="16" y2="12"></line>
              </svg>
              <span>View Pull Requests</span>
            </button>
          )}
          <button
            onClick={() => navigateTo('jobs')}
            className="btn-saas px-4 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-white border border-[#1F2432] rounded-lg text-xs font-bold gap-2"
          >
            <span>All Jobs</span>
          </button>
        </div>
      </div>

      {/* 6-STAGE PIPELINE PROGRESS TRACKER */}
      <div className="glass-card p-4 rounded-xl border border-[#1F2432] space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="font-bold text-white uppercase tracking-wider">6-Stage Autonomous Pipeline</span>
          <span className="text-[#F43F5E] font-bold">
            {activeJob.status === 'pr_opened' || activeJob.status === 'done'
              ? 'Completed'
              : activeJob.status === 'failed'
              ? `Failed at Stage ${pipelineStage}`
              : activeJob.status === 'cancelled'
              ? `Cancelled at Stage ${pipelineStage}`
              : `Stage ${pipelineStage}: ${statusLabel}`}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {[
            { num: 1, tag: '01 / CLONE', title: 'Repo Cloned', doneText: 'Cloned' },
            { num: 2, tag: '02 / ANALYZE', title: 'Retrieve Files', doneText: 'Indexed' },
            { num: 3, tag: '03 / CODE', title: 'Code Patch', doneText: `${activeJobCost?.output_tokens || 0} tokens` },
            { num: 4, tag: '04 / TEST', title: 'Docker Sandbox', doneText: 'Tests' },
            { num: 5, tag: '05 / PUSH', title: 'Git Push', doneText: 'Pushed' },
            {
              num: 6,
              tag: '06 / OPEN PR',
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

            let cardClass = 'bg-[#11141D]/50 border-[#1F2432] opacity-60';
            if (isCurrent) cardClass = 'border-amber-500 bg-amber-500/10 text-amber-300';
            else if (isErrorHere) cardClass = 'border-red-500/50 bg-red-500/10 text-red-300';
            else if (isPassed) cardClass = 'bg-[#11141D] border-[#1F2432]';

            return (
              <div
                key={stage.num}
                className={`p-2.5 rounded-lg border text-xs flex flex-col justify-between ${cardClass}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className={isCurrent ? 'text-amber-400 font-bold' : 'text-[#94A3B8]'}>
                    {stage.tag}
                  </span>
                  {isCurrent ? (
                    <svg className="w-3.5 h-3.5 text-amber-400 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <line x1="12" y1="2" x2="12" y2="6"></line>
                      <line x1="12" y1="18" x2="12" y2="22"></line>
                      <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
                      <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
                      <line x1="2" y1="12" x2="6" y2="12"></line>
                      <line x1="18" y1="12" x2="22" y2="12"></line>
                    </svg>
                  ) : isPassed ? (
                    <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1F2432]"></span>
                  )}
                </div>
                <div className="font-bold text-white mt-1">{stage.title}</div>
                <div className={`text-[10px] font-mono ${isErrorHere ? 'text-red-400' : 'text-emerald-400'}`}>
                  {isCurrent ? 'In progress...' : isErrorHere ? statusLabel : isPassed ? stage.doneText : 'Pending'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MAIN SPLIT WORKSPACE: LOGS + DIFF & PR COMMENTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Terminal Console (7 cols) */}
        <div className="lg:col-span-7 glass-card rounded-2xl border border-[#1F2432] overflow-hidden flex flex-col">
          <div className="bg-[#11141D] px-4 py-2.5 flex items-center justify-between border-b border-[#1F2432]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-white flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`}></span>
                <span>autopr-worker://job-{activeJob.id}</span>
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono">
              <div className="flex items-center gap-1 text-[11px]">
                <button
                  onClick={() => setFilterLevel('all')}
                  className={`px-1.5 py-0.5 rounded ${filterLevel === 'all' ? 'bg-[#F43F5E] text-white' : 'text-[#94A3B8]'}`}
                >
                  All
                </button>
                <button
                  onClick={() => setFilterLevel('git')}
                  className={`px-1.5 py-0.5 rounded ${filterLevel === 'git' ? 'bg-[#F43F5E] text-white' : 'text-[#94A3B8]'}`}
                >
                  Git
                </button>
                <button
                  onClick={() => setFilterLevel('grok')}
                  className={`px-1.5 py-0.5 rounded ${filterLevel === 'grok' ? 'bg-[#F43F5E] text-white' : 'text-[#94A3B8]'}`}
                >
                  LLM
                </button>
                <button
                  onClick={() => setFilterLevel('test')}
                  className={`px-1.5 py-0.5 rounded ${filterLevel === 'test' ? 'bg-[#F43F5E] text-white' : 'text-[#94A3B8]'}`}
                >
                  Tests
                </button>
              </div>

              <label className="flex items-center gap-1.5 cursor-pointer text-[#94A3B8] select-none text-[11px]">
                <input
                  type="checkbox"
                  checked={autoScroll}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoScroll(checked);
                    if (checked) {
                      scrollLogsToBottom();
                    }
                  }}
                  className="rounded bg-[#11141D] border-[#1F2432] text-[#F43F5E] focus:ring-0"
                />
                <span>Auto-scroll</span>
              </label>

              <button onClick={copyAllLogs} className="text-[#94A3B8] hover:text-white text-[11px]">Copy</button>
              <button onClick={refreshJobDetail} className="text-[#F43F5E] hover:underline font-bold text-[11px]">Refresh</button>
            </div>
          </div>

          {/* Logs */}
          <div
            ref={logContainerRef}
            onScroll={handleLogScroll}
            className="p-4 bg-[#07090D] font-mono text-xs text-slate-300 h-96 overflow-y-auto space-y-1.5 leading-relaxed selection:bg-rose-500/30"
          >
            {getFilteredLogs().length === 0 ? (
              <div className="text-[#94A3B8]">Waiting for job events...</div>
            ) : (
              getFilteredLogs().map((item) => {
                let colorClass = 'text-slate-300';
                if (item.step === 'pr_opened' || item.text.includes('passed')) {
                  colorClass = 'text-emerald-400 font-bold';
                } else if (item.level === 'error' || item.step === 'failed') {
                  colorClass = 'text-red-400';
                } else if (item.step === 'testing' || item.step === 'coding' || item.step === 'retrying') {
                  colorClass = 'text-amber-300';
                } else if (item.step === 'cloning' || item.step === 'pushing') {
                  colorClass = 'text-purple-300';
                } else if (item.step === 'analyzing') {
                  colorClass = 'text-blue-300';
                }

                return (
                  <div key={item.id} className={colorClass}>
                    {item.text}
                  </div>
                );
              })
            )}
            {activeJob.errorMessage && (
              <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 whitespace-pre-wrap">
                {activeJob.errorMessage}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 bg-[#11141D]/80 border-t border-[#1F2432] text-[11px] font-mono text-[#94A3B8] flex flex-wrap items-center justify-between gap-2">
            <span>Status: {statusLabel} • Attempts: {activeJob.attempts}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={scrollLogsToBottom}
                className={`px-2 py-0.5 rounded border text-[11px] font-mono transition-colors ${
                  !isNearBottom
                    ? 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40 hover:bg-[#F43F5E]/25 font-bold'
                    : 'bg-[#161A26] text-[#94A3B8] border-[#1F2432] hover:text-white'
                }`}
              >
                ↓ Scroll to bottom
              </button>
              <span className="text-emerald-400">
                {isActive ? 'Polling Active' : 'Execution Finished'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Cost & Diff & PR Comments (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Cost & Tokens */}
          <div className="glass-card p-4 rounded-xl border border-[#1F2432] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[#94A3B8] uppercase">LLM Inference & Cost</span>
              <span className="text-base font-mono font-extrabold text-[#F43F5E]">{formattedCost}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2 rounded bg-[#11141D] border border-[#1F2432]">
                <div className="text-[#94A3B8] text-[10px]">PROMPT TOKENS</div>
                <div className="font-bold text-slate-200">
                  {(activeJobCost?.input_tokens || 0).toLocaleString()} tokens
                </div>
              </div>
              <div className="p-2 rounded bg-[#11141D] border border-[#1F2432]">
                <div className="text-[#94A3B8] text-[10px]">COMPLETION TOKENS</div>
                <div className="font-bold text-slate-200">
                  {(activeJobCost?.output_tokens || 0).toLocaleString()} tokens
                </div>
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[11px] font-mono text-[#94A3B8]">
                <span>Budget Cap: {budgetPercent.toFixed(1)}%</span>
                <span>${maxCostNum.toFixed(2)} Max Limit</span>
              </div>
              <div className="w-full bg-[#1F2432] h-1.5 rounded-full overflow-hidden">
                <div className="bg-[#F43F5E] h-1.5 rounded-full" style={{ width: `${budgetPercent}%` }}></div>
              </div>
            </div>

            {Array.isArray(activeJobCost?.attempts) && activeJobCost.attempts.length > 0 && (
              <div className="pt-3 border-t border-[#1F2432] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#94A3B8] uppercase">
                  <span>Per-Attempt Cost Breakdown</span>
                  <span>{activeJobCost.attempts.length} LLM Call{activeJobCost.attempts.length === 1 ? '' : 's'}</span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {activeJobCost.attempts.map((att, idx) => {
                    const outcome = getAttemptOutcome(
                      att,
                      activeJob,
                      activeJobEvents,
                      activeJobCost.attempts
                    );
                    let outcomeBadgeClass =
                      'bg-amber-500/10 text-amber-400 border border-amber-500/20';
                    if (outcome === 'PASSED') {
                      outcomeBadgeClass =
                        'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                    } else if (outcome === 'FAILED') {
                      outcomeBadgeClass =
                        'bg-red-500/10 text-red-400 border border-red-500/20';
                    }

                    return (
                      <div
                        key={`${att.attempt_number}-${idx}`}
                        className="p-2 rounded bg-[#11141D] border border-[#1F2432] flex items-center justify-between text-xs font-mono"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-white font-bold">Attempt #{att.attempt_number}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${outcomeBadgeClass}`}>
                            {outcome}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-200 font-bold">
                            ${Number.parseFloat(att.cost || 0).toFixed(6)}
                          </span>
                          {(att.input_tokens !== undefined || att.output_tokens !== undefined) && (
                            <span className="text-[10px] text-[#94A3B8] ml-2">
                              ({att.input_tokens || 0} in / {att.output_tokens || 0} out)
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Diff Viewer Component */}
          <DiffViewer diff={activeJobDiff} />

          {/* GitHub PR Review Comments Link */}
          <div className="glass-card p-4 rounded-xl border border-[#1F2432] space-y-3 bg-[#11141D]/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-white flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-[#F43F5E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>GitHub PR Review Feedback Loop</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                Webhook Ready
              </span>
            </div>

            <p className="text-[11px] text-[#94A3B8]">
              Mention <code className="text-slate-200">@autopr</code> in a GitHub PR comment to trigger a follow-up job. Open Pull Requests to inspect a specific PR and its comments.
            </p>

            <button
              onClick={() => navigateTo('pull-requests')}
              className="w-full btn-saas py-2 bg-[#11141D] hover:bg-[#1A1F2E] text-[#F43F5E] border border-[#F43F5E]/30 rounded-lg text-xs font-bold gap-2"
            >
              <span>Browse Pull Requests & Comments →</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
