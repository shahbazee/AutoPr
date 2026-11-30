import React, { useState, useEffect } from 'react';
import { ACTIVE_JOB_STATUSES, useApp } from '../context/AppContext';

export default function Navbar() {
  const {
    currentView,
    navigateTo,
    setIsCustomTaskModalOpen,
    jobs,
    pullRequests,
    activeJob,
    isAuthenticated,
    displayUsername,
    user,
    loginWithGitHub,
    loadRepos,
    loadJobs,
    loadPullRequests,
    loadBillingBalance,
    loadBillingUsage,
    addToast,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 8 : false
  );

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const activeJobCount = jobs.filter((j) => ACTIVE_JOB_STATUSES.has(j.status)).length;
  const avatarInitial = displayUsername ? displayUsername.charAt(0).toUpperCase() : 'G';

  const handleOpenCustomTask = () => {
    if (!isAuthenticated) {
      addToast('Please connect your GitHub account first.', 'info');
      loginWithGitHub();
      return;
    }
    setIsCustomTaskModalOpen(true);
  };

  const handleNavClick = (viewId) => {
    navigateTo(viewId);
    if (isAuthenticated) {
      if (viewId === 'repos') loadRepos();
      if (viewId === 'jobs') loadJobs();
      if (viewId === 'pull-requests') loadPullRequests();
      if (viewId === 'billing') {
        loadBillingBalance();
        loadBillingUsage();
      }
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-200 ${
        isScrolled
          ? 'bg-[#090A0F]/85 backdrop-blur-md border-[#1F2432] shadow-lg shadow-black/25'
          : 'bg-[#090A0F] border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigateTo('landing')}
            className="flex items-center gap-2.5 group focus:outline-none shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-[#F43F5E] flex items-center justify-center font-bold text-white text-base shadow-sm group-hover:bg-[#E11D48] transition-colors">
              A
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-extrabold text-lg tracking-tight text-white font-['Plus_Jakarta_Sans']">AutoPR</span>
              <span className="text-[10px] font-mono uppercase bg-[#2E0A15] text-[#F43F5E] font-bold px-1.5 py-0.5 rounded border border-[#F43F5E]/20 whitespace-nowrap">
                AI Agent
              </span>
            </div>
          </button>

          {/* Desktop Nav Items */}
          <nav className="hidden xl:flex items-center gap-0.5 text-xs font-medium">
            <button
              onClick={() => handleNavClick('landing')}
              className={`px-2 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                currentView === 'landing' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => handleNavClick('repos')}
              className={`px-2 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                currentView === 'repos' || currentView === 'repo-issues' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              Repositories
            </button>
            <button
              onClick={() => handleNavClick('jobs')}
              className={`px-2 py-1.5 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                currentView === 'jobs' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              <span>Jobs</span>
              <span className="text-xs bg-[#161A26] text-[#94A3B8] px-1.5 py-0.5 rounded-full font-mono border border-[#1F2432]">
                {jobs.length}
              </span>
            </button>
            <button
              onClick={() => handleNavClick('pull-requests')}
              className={`px-2 py-1.5 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                currentView === 'pull-requests' || currentView === 'pr-detail' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              <span>Pull Requests</span>
              <span className="text-xs bg-[#161A26] text-[#94A3B8] px-1.5 py-0.5 rounded-full font-mono border border-[#1F2432]">
                {pullRequests.length}
              </span>
            </button>
            <button
              onClick={() => handleNavClick('job-detail')}
              className={`px-2 py-1.5 rounded-md transition-colors flex items-center gap-2 whitespace-nowrap ${
                currentView === 'job-detail' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              <span>Live Console</span>
              {activeJobCount > 0 && (
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F43F5E] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F43F5E]"></span>
                </span>
              )}
            </button>
            <button
              onClick={() => handleNavClick('billing')}
              className={`px-2 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                currentView === 'billing' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              Billing
            </button>
            <button
              onClick={() => handleNavClick('settings')}
              className={`px-2 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                currentView === 'settings' ? 'text-white font-semibold bg-white/5' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
              }`}
            >
              Settings
            </button>
          </nav>
        </div>

        {/* Right CTA & Account Cluster */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleOpenCustomTask}
            className="btn-saas px-3 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold shadow-sm gap-1.5 transition-all whitespace-nowrap"
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>New Job</span>
          </button>

          {/* GitHub User Pill */}
          <div className="hidden sm:flex items-center pl-2.5 border-l border-[#1F2432]">
            {isAuthenticated ? (
              <button
                onClick={() => navigateTo('settings')}
                className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#11141D] hover:bg-[#1A1F2E] border border-[#1F2432] transition-colors text-xs whitespace-nowrap"
                title={`GitHub Account: @${displayUsername || 'connected'}`}
              >
                <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-rose-500 to-indigo-600 text-white flex items-center justify-center font-bold text-[10px]">
                  {avatarInitial}
                </div>
                <span className="font-mono text-slate-200">@{displayUsername || 'user'}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    user?.github_connected === false ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  title={user?.github_connected === false ? 'GitHub Disconnected' : 'DRF Backend Connected'}
                ></span>
              </button>
            ) : (
              <button
                onClick={loginWithGitHub}
                className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#11141D] hover:bg-[#1A1F2E] border border-[#1F2432] transition-colors text-xs whitespace-nowrap"
                title="Sign in with GitHub OAuth"
              >
                <div className="w-5 h-5 rounded-full bg-[#161A26] text-[#94A3B8] flex items-center justify-center font-bold text-[10px]">
                  G
                </div>
                <span className="font-mono text-slate-200">Connect GitHub</span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Not signed in"></span>
              </button>
            )}
          </div>

          {/* Mobile Menu Hamburger */}
          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#11141D]"
            aria-label="Toggle Navigation"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-b border-[#1F2432] bg-[#11141D] px-4 py-3 space-y-1">
          <button
            onClick={() => { handleNavClick('landing'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-[#1A1F2E]"
          >
            Overview & Landing
          </button>
          <button
            onClick={() => { handleNavClick('repos'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-[#1A1F2E]"
          >
            Repositories
          </button>
          <button
            onClick={() => { handleNavClick('jobs'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-[#1A1F2E] flex items-center justify-between"
          >
            <span>Jobs Queue</span>
            <span className="text-xs bg-[#161A26] px-2 py-0.5 rounded-full font-mono">{jobs.length} Total</span>
          </button>
          <button
            onClick={() => { handleNavClick('pull-requests'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-[#1A1F2E] flex items-center justify-between"
          >
            <span>Pull Requests</span>
            <span className="text-xs bg-[#161A26] px-2 py-0.5 rounded-full font-mono">{pullRequests.length} Total</span>
          </button>
          <button
            onClick={() => { handleNavClick('job-detail'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-[#F43F5E] bg-[#F43F5E]/10"
          >
            Live Execution Console {activeJob ? `(#${activeJob.id})` : ''}
          </button>
          <button
            onClick={() => { handleNavClick('billing'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-[#1A1F2E]"
          >
            Billing & Usage
          </button>
          <button
            onClick={() => { handleNavClick('settings'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-[#1A1F2E]"
          >
            Settings & DRF Config
          </button>
        </div>
      )}
    </header>
  );
}
