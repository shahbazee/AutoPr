import React, { useState, useEffect } from 'react';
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
      const initialId = selectedRepo?.id || repositories[0]?.id || '';
      setSelectedRepoId(initialId ? String(initialId) : '');
    }
  }, [isCustomTaskModalOpen, repositories, selectedRepo]);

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
    <div className="fixed inset-0 z-50 bg-[#090A0F]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-card rounded-2xl max-w-lg w-full p-6 border border-[#1F2432] space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1F2432] pb-3">
          <h3 className="font-bold text-base text-[#F8FAFC] font-['Plus_Jakarta_Sans']">
            Describe Plain English Task
          </h3>
          <button
            onClick={() => setIsCustomTaskModalOpen(false)}
            className="text-[#94A3B8] hover:text-white p-1"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-mono font-bold text-[#94A3B8] uppercase mb-1">
              Target Repository
            </label>
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="w-full p-2 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#F43F5E]"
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

          <div>
            <label className="block text-xs font-mono font-bold text-[#94A3B8] uppercase mb-1">
              Task Title / Objective
            </label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Handle JWT refresh token expiry gracefully"
              className="w-full p-2.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs text-white focus:outline-none focus:border-[#F43F5E]"
            />
          </div>

          <div>
            <label className="block text-xs font-mono font-bold text-[#94A3B8] uppercase mb-1">
              Task Instructions & Reproduction Context
            </label>
            <textarea
              rows="4"
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Describe which file to touch, expected test assertion, and acceptance criteria..."
              className="w-full p-2.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs text-[#94A3B8] focus:outline-none focus:border-[#F43F5E] leading-relaxed"
            ></textarea>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1F2432]">
            <button
              type="button"
              onClick={() => setIsCustomTaskModalOpen(false)}
              className="btn-saas px-4 py-2 text-xs text-[#94A3B8] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-saas px-5 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold shadow-sm"
            >
              Proceed to Runner Config
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
