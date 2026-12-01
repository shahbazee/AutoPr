import React, { useState } from 'react';
import { LayoutDashboard, Menu, Plus, User, X } from 'lucide-react';
import { ACTIVE_JOB_STATUSES, useApp } from '../context/AppContext';

function AutoPRLogoMark() {
  return (
    <svg className="w-7 h-7 shrink-0" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#16191C" />
      <path
        d="M16 6.5A9.5 9.5 0 0 1 25.5 16h-3.4A6.1 6.1 0 0 0 16 9.9V6.5Z"
        fill="#2C89FC"
      />
      <path
        d="M25.5 16A9.5 9.5 0 0 1 16 25.5v-3.4a6.1 6.1 0 0 0 6.1-6.1h3.4Z"
        fill="#FFFFFF"
      />
      <path
        d="M16 25.5A9.5 9.5 0 0 1 6.5 16h3.4A6.1 6.1 0 0 0 16 22.1v3.4Z"
        fill="#2C89FC"
        fillOpacity="0.55"
      />
      <path
        d="M6.5 16A9.5 9.5 0 0 1 16 6.5v3.4A6.1 6.1 0 0 0 9.9 16H6.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export default function Navbar() {
  const {
    currentView,
    navigateTo,
    scrollToSection,
    setIsCustomTaskModalOpen,
    jobs,
    pullRequests,
    activeJob,
    isAuthenticated,
    user,
    loginWithGitHub,
    loadRepos,
    loadJobs,
    loadPullRequests,
    loadBillingBalance,
    loadBillingUsage,
    loadAnalytics,
    openDiffsExplorer,
    addToast,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeJobCount = jobs.filter((j) => ACTIVE_JOB_STATUSES.has(j.status)).length;
  const diffCount = jobs.filter((j) => j.hasDiff).length;
  const isLanding = currentView === 'landing' || !isAuthenticated;

  const handleOpenCustomTask = () => {
    if (!isAuthenticated) {
      addToast('Please connect your GitHub account first.', 'info');
      loginWithGitHub();
      return;
    }
    setIsCustomTaskModalOpen(true);
  };

  const handleNavClick = (viewId) => {
    if (viewId === 'diffs') {
      openDiffsExplorer();
      return;
    }
    navigateTo(viewId);
    if (isAuthenticated) {
      if (viewId === 'dashboard') loadAnalytics();
      if (viewId === 'repos') loadRepos();
      if (viewId === 'jobs') loadJobs();
      if (viewId === 'pull-requests') loadPullRequests();
      if (viewId === 'billing') {
        loadBillingBalance();
        loadBillingUsage();
      }
    }
  };

  const navLinkClass = (active) =>
    `px-3 py-1.5 rounded-lg text-[13.5px] transition-all duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
      active
        ? 'bg-[#16191C] text-white font-semibold'
        : 'text-[#374151] hover:text-[#004AC6] hover:bg-[#EEF0FF] font-medium'
    }`;

  const landingNavLinkClass =
    "relative px-3.5 py-2 rounded-full text-[14px] tracking-[-0.01em] font-medium text-[#1F2937] hover:text-[#004AC6] hover:bg-[#EEF0FF] active:scale-[0.98] transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] after:content-[''] after:absolute after:left-4 after:right-4 after:bottom-1 after:h-[2px] after:rounded-full after:bg-[#004AC6] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200 after:origin-center";

  if (isLanding) {
    return (
      <header className="fixed top-3 inset-x-0 z-50 px-4 sm:px-6 lg:px-8 pointer-events-none">
        <div className="pointer-events-auto max-w-6xl mx-auto h-14 px-2.5 pl-4 rounded-full bg-white border border-[#E5E7EB] shadow-[0_8px_28px_-12px_rgba(22,25,28,0.12)] flex items-center justify-between gap-3">
          {/* Left: Brand Logo */}
          <div className="md:flex-1 flex items-center justify-start">
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className="flex items-center gap-2.5 group focus:outline-none shrink-0 cursor-pointer"
            >
              <AutoPRLogoMark />
              <span className="font-bold text-[17px] tracking-[-0.03em] text-[#16191C]">
                AutoPR
              </span>
            </button>
          </div>

          {/* Center: Landing Navigation Links */}
          <nav
            aria-label="Homepage navigation"
            className="hidden md:flex items-center justify-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => scrollToSection('hero')}
              className={landingNavLinkClass}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('workflow')}
              className={landingNavLinkClass}
            >
              Workflow
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('security')}
              className={landingNavLinkClass}
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className={landingNavLinkClass}
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className={landingNavLinkClass}
            >
              Pricing
            </button>
          </nav>

          {/* Right: Login (Guest) or Dashboard + User Icon (Logged-In) */}
          <div className="md:flex-1 flex items-center justify-end gap-2 shrink-0">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  title="Account Settings"
                  aria-label="Account Settings"
                  className="hidden sm:inline-flex relative w-9 h-9 rounded-full bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#E5E7EB] text-[#16191C] items-center justify-center transition-colors cursor-pointer"
                >
                  <User className="w-4 h-4" strokeWidth={2} />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                      user?.github_connected === false
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  title="Open Dashboard"
                  aria-label="Open Dashboard"
                  className="inline-flex h-10 items-center gap-1.5 px-4 rounded-full bg-[#16191C] hover:bg-[#272B30] text-white text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>Dashboard</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={loginWithGitHub}
                title="Sign in with GitHub OAuth"
                className="inline-flex h-10 items-center px-5 rounded-full bg-[#16191C] hover:bg-[#272B30] text-white text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Log in
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-full text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7] cursor-pointer"
              aria-label="Toggle Navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Landing Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="pointer-events-auto md:hidden max-w-6xl mx-auto mt-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 space-y-1 shadow-lg">
            {[
              { id: 'hero', label: 'Home' },
              { id: 'workflow', label: 'Workflow' },
              { id: 'security', label: 'Security' },
              { id: 'about', label: 'About Us' },
              { id: 'pricing', label: 'Pricing' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  scrollToSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#16191C] hover:bg-[#F7F7F7] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  handleNavClick('settings');
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#16191C] hover:bg-[#F7F7F7] flex items-center gap-2 cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>Account Settings</span>
              </button>
            )}
          </div>
        )}
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-white border-[#E5E7EB] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => navigateTo('landing')}
          className="flex items-center gap-2.5 group focus:outline-none shrink-0 cursor-pointer"
        >
          <AutoPRLogoMark />
          <div className="flex items-center gap-2">
            <span className="font-bold text-[17px] tracking-[-0.03em] text-[#16191C]">
              AutoPR
            </span>
            <span className="hidden 2xl:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]">
              Workspace
            </span>
          </div>
        </button>

        {/* Centered Workspace Navigation */}
        <nav aria-label="Dashboard navigation" className="hidden xl:flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className={navLinkClass(currentView === 'dashboard')}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('repos')}
              className={navLinkClass(currentView === 'repos' || currentView === 'repo-issues')}
            >
              Repositories
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('jobs')}
              className={navLinkClass(currentView === 'jobs')}
            >
              <span>Jobs</span>
              <span
                className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
                  currentView === 'jobs'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]'
                }`}
              >
                {jobs.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('job-detail')}
              className={navLinkClass(currentView === 'job-detail')}
            >
              <span>Console</span>
              {activeJobCount > 0 && (
                <span className="flex h-2 w-2 relative" title="Active job running">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#2C89FC] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2C89FC]"></span>
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('diffs')}
              className={navLinkClass(currentView === 'diffs')}
            >
              <span>Code Diffs</span>
              <span
                className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
                  currentView === 'diffs'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/20'
                }`}
              >
                {diffCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('pull-requests')}
              className={navLinkClass(currentView === 'pull-requests' || currentView === 'pr-detail')}
            >
              <span>Pull Requests</span>
              <span
                className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
                  currentView === 'pull-requests' || currentView === 'pr-detail'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#F7F7F7] text-[#525A65] border border-[#E5E7EB]'
                }`}
              >
                {pullRequests.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('billing')}
              className={navLinkClass(currentView === 'billing')}
            >
              Billing
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className={navLinkClass(currentView === 'settings')}
            >
              Settings
            </button>
          </nav>

        {/* Right Account & CTA Cluster */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className="hidden sm:inline-flex relative w-9 h-9 rounded-full bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#E5E7EB] transition-colors text-[#16191C] items-center justify-center cursor-pointer"
            title="Account Settings"
            aria-label="Account Settings"
          >
            <User className="w-4 h-4" strokeWidth={2} />
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                user?.github_connected === false ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              title={user?.github_connected === false ? 'GitHub Disconnected' : 'Connected'}
            ></span>
          </button>

          <button
            type="button"
            onClick={handleOpenCustomTask}
            className="btn-forge btn-forge-primary min-h-[38px] px-3.5 py-1.5 rounded-lg text-[13px] font-semibold gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} />
            <span>New Job</span>
          </button>

          {/* Mobile Menu Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#525A65] hover:text-[#16191C] hover:bg-[#F7F7F7] border border-transparent hover:border-[#E5E7EB] cursor-pointer"
            aria-label="Toggle Navigation"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Subtle Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="forge-scroll-progress h-[2px] w-full absolute bottom-0 left-0 pointer-events-none"
      />

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#E5E7EB] bg-white px-4 py-3 space-y-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  handleNavClick('landing');
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#525A65] hover:bg-[#F7F7F7]"
              >
                ← Back to Homepage
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('dashboard');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentView === 'dashboard'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                Dashboard Analytics
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('repos');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentView === 'repos' || currentView === 'repo-issues'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                Repositories
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('jobs');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between ${
                  currentView === 'jobs'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                <span>Jobs Queue</span>
                <span className="text-xs bg-[#F7F7F7] text-[#525A65] px-2 py-0.5 rounded-full font-mono border border-[#E5E7EB]">
                  {jobs.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('job-detail');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between ${
                  currentView === 'job-detail'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                <span>Live Console {activeJob ? `(#${activeJob.id})` : ''}</span>
                {activeJobCount > 0 && <span className="w-2 h-2 rounded-full bg-[#2C89FC]"></span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('diffs');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between ${
                  currentView === 'diffs'
                    ? 'bg-[#16191C] text-white'
                    : 'bg-[#EBF4FF] text-[#2C89FC]'
                }`}
              >
                <span>Code Diffs</span>
                <span className="text-xs bg-white text-[#2C89FC] px-2 py-0.5 rounded-full font-mono border border-[#2C89FC]/20">
                  {diffCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('pull-requests');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between ${
                  currentView === 'pull-requests' || currentView === 'pr-detail'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                <span>Pull Requests</span>
                <span className="text-xs bg-[#F7F7F7] text-[#525A65] px-2 py-0.5 rounded-full font-mono border border-[#E5E7EB]">
                  {pullRequests.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('billing');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentView === 'billing'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                Billing &amp; Usage
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick('settings');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentView === 'settings'
                    ? 'bg-[#16191C] text-white'
                    : 'text-[#16191C] hover:bg-[#F7F7F7]'
                }`}
              >
                Settings
              </button>
        </div>
      )}
    </header>
  );
}
