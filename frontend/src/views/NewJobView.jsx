import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, GitBranch, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

const TASK_PRESETS = [
  {
    label: 'Fix failing unit tests',
    title: 'Diagnose and fix failing test suite assertions',
    desc: 'Inspect the failing test output, trace the root cause in the source modules, apply a minimal patch, and verify all tests pass.',
  },
  {
    label: 'Add input validation + tests',
    title: 'Add strict request payload validation and unit tests',
    desc: 'Validate edge-case inputs cleanly, return clear 400 error responses on invalid payloads, and add regression tests.',
  },
  {
    label: 'Fix bug & edge case',
    title: 'Handle null/empty edge case safely without breaking existing callers',
    desc: 'Guard against missing fields or empty collections and add unit tests covering both valid and edge-case inputs.',
  },
];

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
    toggleRepoStatus,
    addToast,
  } = useApp();

  const initialRepoId =
    selectedIssue?.repoId ||
    selectedRepo?.id ||
    repositories.find((r) => r.isActive)?.id ||
    repositories[0]?.id ||
    '';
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
      selectedIssue?.repoId ||
      selectedRepo?.id ||
      repositories.find((r) => r.isActive)?.id ||
      repositories[0]?.id ||
      '';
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

  const activeRepo = repositories.find((r) => String(r.id) === String(repoId)) || null;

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
    <section className="page-view space-y-6 max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#525A65]">
        <button
          type="button"
          onClick={() => navigateTo('repos')}
          className="hover:text-[#16191C] flex items-center gap-1.5 font-medium cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Repositories</span>
        </button>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#16191C] font-medium">Configure Autonomous Job</span>
      </div>

      <div className="pb-5 border-b border-[#E5E7EB]">
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
          Configure AI PR Dispatch
        </h1>
        <p className="text-sm text-[#525A65] mt-1">
          Choose the target repository and describe the task or issue for AutoPR to solve, test, and open as a Pull Request.
        </p>
      </div>

      {!isAuthenticated ? (
        <div className="forge-card p-10 text-center space-y-4">
          <p className="text-xs text-[#525A65]">
            Connect your GitHub account to create and dispatch AutoPR jobs.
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-8 forge-card p-6 sm:p-7 space-y-5">
            {!selectedIssue && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#525A65]">Quick task templates</div>
                <div className="flex flex-wrap gap-2">
                  {TASK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setTaskTitle(preset.title);
                        setTaskDesc(preset.desc);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#F7F7F7] hover:bg-[#EBF4FF] hover:text-[#2C89FC] border border-[#E5E7EB] hover:border-[#2C89FC]/30 text-xs font-medium text-[#16191C] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="new-job-repo" className="block text-xs font-semibold text-[#16191C]">
                Target Repository
              </label>
              <select
                id="new-job-repo"
                value={repoId}
                onChange={(e) => setRepoId(e.target.value)}
                required
                className="forge-field w-full px-3 py-2.5 rounded-xl text-xs font-mono"
              >
                {repositories.length === 0 ? (
                  <option value="">No synced repositories available</option>
                ) : (
                  repositories.map((repo) => (
                    <option key={repo.id} value={String(repo.id)}>
                      {repo.isActive ? repo.name : `${repo.name} (OFF)`}
                    </option>
                  ))
                )}
              </select>
              {activeRepo && !activeRepo.isActive && (
                <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-800">
                  <span>
                    <strong className="font-mono">{activeRepo.name}</strong> is currently switched OFF.
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleRepoStatus(activeRepo, true)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0 cursor-pointer"
                  >
                    Turn Repo ON
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-job-title" className="block text-xs font-semibold text-[#16191C]">
                Task / Issue Objective
              </label>
              <input
                id="new-job-title"
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Describe the change you want AutoPR to implement..."
                className="forge-field w-full px-3 py-2.5 rounded-xl text-sm font-medium placeholder-[#6B7280]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-job-desc" className="block text-xs font-semibold text-[#16191C]">
                Task Instructions &amp; Acceptance Criteria
              </label>
              <textarea
                id="new-job-desc"
                rows="5"
                data-lenis-prevent
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="Optional details, specific files to modify, or test expectations..."
                className="forge-field w-full px-3 py-2.5 rounded-xl text-sm placeholder-[#6B7280] leading-relaxed overscroll-contain resize-y"
              ></textarea>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => navigateTo('repos')}
                className="btn-forge btn-forge-secondary px-4 py-2 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingJob || (activeRepo && !activeRepo.isActive)}
                className="btn-forge btn-forge-primary px-6 py-2 rounded-xl text-xs gap-2 disabled:opacity-50"
              >
                <span>{isCreatingJob ? 'Starting...' : 'Run AutoPR Job'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Right Pre-Flight Summary */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="forge-card p-5 space-y-4">
              <div className="font-semibold text-sm text-[#16191C]">Pre-Flight Run Profile</div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] flex items-center justify-between gap-2">
                  <span className="text-[#525A65]">Repository</span>
                  <span className="font-mono font-semibold text-[#16191C] truncate">
                    {activeRepo?.name || 'Not selected'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] flex items-center justify-between gap-2">
                  <span className="text-[#525A65]">Base Branch</span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#16191C]">
                    <GitBranch className="w-3 h-3 text-[#2C89FC]" />
                    <span>{activeRepo?.defaultBranch || 'main'}</span>
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] flex items-center justify-between gap-2">
                  <span className="text-[#525A65]">Hard Cost Ceiling</span>
                  <span className="font-mono font-semibold text-[#2C89FC] bg-[#EBF4FF] px-2.5 py-0.5 rounded-full border border-[#2C89FC]/20">
                    $1.00 Max
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] space-y-2 text-xs text-[#525A65]">
                {[
                  'Clones repository & indexes AST context',
                  'Synthesizes minimal unified diff patch',
                  'Runs tests in isolated Docker (up to 3 retries)',
                  'Opens Pull Request & streams diff to Code Diffs tab',
                ].map((step) => (
                  <div key={step} className="flex items-start gap-2 text-[#16191C]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2C89FC] shrink-0 mt-0.5" />
                    <span className="text-xs leading-snug">{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="forge-sky-card p-4 flex items-start gap-3 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#2C89FC] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[#16191C]">Ephemeral Docker Sandbox</div>
                <p className="text-[#4B5563] leading-relaxed">
                  External network egress is disabled during test runs and secrets are never persisted.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
