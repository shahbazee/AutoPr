import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export default function NewJobView() {
  const {
    repositories,
    selectedRepo,
    selectedIssue,
    isAuthenticated,
    loginWithGitHub,
    navigateTo,
    dispatchNewJob,
    isCreatingJob,
    addToast,
  } = useApp();

  const initialRepoId =
    selectedIssue?.repoId || selectedRepo?.id || repositories[0]?.id || '';
  const [repoId, setRepoId] = useState(initialRepoId ? String(initialRepoId) : '');
  const [taskTitle, setTaskTitle] = useState(
    selectedIssue
      ? selectedIssue.isCustom
        ? selectedIssue.title
        : `#${selectedIssue.number}: ${selectedIssue.title}`
      : ''
  );
  const [taskDesc, setTaskDesc] = useState(selectedIssue?.description || '');

  useEffect(() => {
    const nextRepoId =
      selectedIssue?.repoId || selectedRepo?.id || repositories[0]?.id || '';
    if (nextRepoId) {
      setRepoId(String(nextRepoId));
    }
    if (selectedIssue) {
      setTaskTitle(
        selectedIssue.isCustom
          ? selectedIssue.title || ''
          : `#${selectedIssue.number}: ${selectedIssue.title}`
      );
      setTaskDesc(selectedIssue.description || '');
    } else {
      setTaskTitle('');
      setTaskDesc('');
    }
  }, [repositories, selectedIssue, selectedRepo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericRepoId = Number(repoId);
    if (!numericRepoId) {
      addToast('Please select a synced repository first.', 'warning');
      navigateTo('repos');
      return;
    }

    const combinedTaskText = taskDesc.trim()
      ? `${taskTitle.trim()}\n\n${taskDesc.trim()}`
      : taskTitle.trim();

    const issueNumber =
      selectedIssue && !selectedIssue.isCustom && selectedIssue.number
        ? selectedIssue.number
        : null;

    await dispatchNewJob({
      repositoryId: numericRepoId,
      taskText: combinedTaskText,
      issueNumber,
    });
  };

  return (
    <section className="page-view space-y-6 max-w-3xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
        <button onClick={() => navigateTo('repos')} className="hover:text-white">← Repositories</button>
        <span>/</span>
        <span className="text-white">Job Configuration</span>
      </div>

      <div className="pb-4 border-b border-[#1F2432]">
        <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">Configure AI PR Dispatch</h1>
        <p className="text-xs text-[#94A3B8] mt-1">
          Select a target repository and describe the task or issue to resolve.
        </p>
      </div>

      {!isAuthenticated ? (
        <div className="glass-card p-8 rounded-2xl border border-[#1F2432] text-center space-y-4">
          <p className="text-xs text-[#94A3B8]">
            Connect your GitHub account to create and dispatch AutoPR jobs.
          </p>
          <button
            onClick={loginWithGitHub}
            className="btn-saas px-5 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Connect GitHub Repository
          </button>
        </div>
      ) : (
      /* Form Card */
      <form onSubmit={handleSubmit} className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-6">
        {/* Repo & Task */}
        <div className="space-y-2">
          <label className="block text-xs font-mono font-bold text-[#94A3B8] uppercase">
            Target Repository
          </label>
          <select
            value={repoId}
            onChange={(e) => setRepoId(e.target.value)}
            required
            className="w-full p-2.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs font-mono text-slate-300 focus:outline-none focus:border-[#F43F5E]"
          >
            {repositories.length === 0 ? (
              <option value="">No synced repositories available</option>
            ) : (
              repositories.map((repo) => (
                <option key={repo.id} value={String(repo.id)}>
                  {repo.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-mono font-bold text-[#94A3B8] uppercase">
            Task / Issue Objective
          </label>
          <input
            type="text"
            required
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Describe the change you want AutoPR to implement..."
            className="w-full p-2.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs font-semibold text-white focus:outline-none focus:border-[#F43F5E]"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-mono font-bold text-[#94A3B8] uppercase">
            Task Instructions & Reproduction Context
          </label>
          <textarea
            rows="3"
            value={taskDesc}
            onChange={(e) => setTaskDesc(e.target.value)}
            placeholder="Optional details, acceptance criteria, or files to focus on..."
            className="w-full p-2.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs text-[#94A3B8] leading-relaxed focus:outline-none focus:border-[#F43F5E]"
          ></textarea>
        </div>

        {/* Budget Cap */}
        <div className="p-3 rounded-xl bg-[#11141D] border border-[#1F2432] flex items-center justify-between text-xs">
          <div>
            <span className="font-bold text-slate-200">Hard Cost Ceiling Cap</span>
            <p className="text-[11px] text-[#94A3B8]">Worker aborts if LLM token consumption exceeds this limit.</p>
          </div>
          <div className="font-mono text-[#F43F5E] font-bold text-sm">$1.00 Max</div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1F2432]">
          <button
            type="button"
            onClick={() => navigateTo('repos')}
            className="btn-saas px-4 py-2 text-xs text-[#94A3B8] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isCreatingJob}
            className="btn-saas px-6 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold shadow-md gap-2 disabled:opacity-50"
          >
            <span>{isCreatingJob ? 'Dispatching...' : 'Spawn AutoPR Runner'}</span>
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </div>
      </form>
      )}
    </section>
  );
}
