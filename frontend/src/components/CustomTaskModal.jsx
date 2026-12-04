import React, { useState, useEffect } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function CustomTaskModal() {
  const {
    isCustomTaskModalOpen,
    setIsCustomTaskModalOpen,
    repositories,
    selectedRepo,
    navigateTo,
    setSelectedRepo,
    setSelectedIssue,
    addToast,
    displayUsername,
  } = useApp();

  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');

  useEffect(() => {
    if (isCustomTaskModalOpen) {
      const initialId =
        selectedRepo?.id ||
        repositories.find((r) => r.isActive)?.id ||
        repositories[0]?.id ||
        '';
      setSelectedRepoId(initialId ? String(initialId) : '');
    }
  }, [isCustomTaskModalOpen, repositories, selectedRepo]);

  useEffect(() => {
    if (!isCustomTaskModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsCustomTaskModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCustomTaskModalOpen, setIsCustomTaskModalOpen]);

  if (!isCustomTaskModalOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const repo = repositories.find((r) => String(r.id) === String(selectedRepoId)) || repositories[0];
    if (!repo) {
      setIsCustomTaskModalOpen(false);
      addToast('Sync at least one repository before creating a task.', 'warning');
      navigateTo('repos');
      return;
    }

    setSelectedRepo(repo);
    setSelectedIssue({
      id: null,
      number: null,
      repoId: repo.id,
      repoName: repo.name,
      title: taskTitle || 'Custom Prompt Task',
      description: taskDesc || '',
      author: displayUsername || 'user',
      labels: ['custom-task', 'prompt'],
      isCustom: true,
    });

    setTaskTitle('');
    setTaskDesc('');
    setIsCustomTaskModalOpen(false);
    navigateTo('new-job');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-task-modal-title"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setIsCustomTaskModalOpen(false);
        }
      }}
      className="fixed inset-0 z-50 bg-[#16191C]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
    >
      <div
        data-lenis-prevent
        className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto overscroll-contain p-6 border border-[#E5E7EB] forge-elevated-shadow space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
          <div>
            <h3
              id="custom-task-modal-title"
              className="font-semibold text-lg tracking-[-0.02em] text-[#16191C]"
            >
              Describe Plain English Task
            </h3>
            <p className="text-xs text-[#525A65] mt-0.5">
              Target a synced repository and specify expected behavior or tests.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCustomTaskModalOpen(false)}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="custom-task-repo"
              className="block text-xs font-medium text-[#16191C] mb-1.5"
            >
              Target Repository
            </label>
            <select
              id="custom-task-repo"
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="forge-field w-full px-3 py-2.5 rounded-lg text-xs font-mono"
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
          </div>

          <div>
            <label
              htmlFor="custom-task-title"
              className="block text-xs font-medium text-[#16191C] mb-1.5"
            >
              Task Title / Objective
            </label>
            <input
              id="custom-task-title"
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Handle JWT refresh token expiry gracefully"
              className="forge-field w-full px-3 py-2.5 rounded-lg text-sm placeholder-[#6B7280]"
            />
          </div>

          <div>
            <label
              htmlFor="custom-task-desc"
              className="block text-xs font-medium text-[#16191C] mb-1.5"
            >
              Task Instructions & Reproduction Context
            </label>
            <textarea
              id="custom-task-desc"
              rows="5"
              data-lenis-prevent
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Describe which file to touch, expected test assertion, and acceptance criteria..."
              className="forge-field w-full px-3 py-2.5 rounded-lg text-sm placeholder-[#6B7280] leading-relaxed overscroll-contain resize-y min-h-[120px] max-h-[280px]"
            ></textarea>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setIsCustomTaskModalOpen(false)}
              className="btn-forge btn-forge-secondary px-4 py-2 rounded-lg text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-forge btn-forge-primary px-5 py-2 rounded-lg text-xs gap-1.5"
            >
              <span>Proceed to Runner Config</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
