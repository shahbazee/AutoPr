import React from 'react';
import { ArrowRight, ArrowUp, GitBranch, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

const CURRENT_YEAR = new Date().getFullYear();

function FooterLogoMark() {
  return (
    <svg className="w-8 h-8 shrink-0" viewBox="0 0 32 32" fill="none" aria-hidden="true">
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

export default function Footer() {
  const {
    navigateTo,
    scrollToSection,
    scrollToTop,
    openDiffsExplorer,
    isAuthenticated,
    loginWithGitHub,
  } = useApp();

  const handleLink = (viewId, protectedRoute = false) => {
    if (protectedRoute && !isAuthenticated) {
      loginWithGitHub();
      return;
    }
    if (viewId === 'diffs') {
      openDiffsExplorer();
      return;
    }
    navigateTo(viewId);
  };

  return (
    <footer className="border-t border-[#E5E7EB] bg-gradient-to-b from-white via-[#F9FAFB] to-[#F3F6FB] text-[#525A65]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 sm:pt-14 sm:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand Narrative & Primary Action */}
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-3">
              <FooterLogoMark />
              <div>
                <div className="font-bold text-base tracking-[-0.02em] text-[#16191C]">
                  AutoPR
                </div>
                <div className="text-xs text-[#6B7280]">
                  Autonomous GitHub Issue-to-PR Platform
                </div>
              </div>
            </div>

            <p className="text-sm text-[#525A65] leading-relaxed max-w-md">
              Built for engineering teams that verify before merging. Every repository patch is retrieved via AST context, tested in ephemeral sandboxes, and delivered as a clean Pull Request.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  isAuthenticated ? handleLink('dashboard', true) : loginWithGitHub()
                }
                className="btn-forge btn-forge-primary min-h-[38px] px-4 py-2 rounded-xl text-xs gap-2"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>
                  {isAuthenticated ? 'Open Workspace' : 'Connect GitHub'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('security')}
                className="btn-forge btn-forge-secondary min-h-[38px] px-4 py-2 rounded-xl text-xs gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#1A73E8]" />
                <span>Sandbox Security</span>
              </button>
            </div>
          </div>

          {/* Structured Footer Navigation Columns */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
            {/* Column 1: Product */}
            <div className="space-y-3.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#16191C]">
                Product
              </div>
              <ul className="space-y-2.5">
                {[
                  { id: 'hero', label: 'Overview' },
                  { id: 'workflow', label: 'Workflow' },
                  { id: 'security', label: 'Security' },
                  { id: 'about', label: 'About Us' },
                  { id: 'pricing', label: 'Pricing' },
                ].map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 2: Authenticated Workspace or Unauthenticated Onboarding */}
            <div className="space-y-3.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#16191C]">
                {isAuthenticated ? 'Workspace' : 'Get Started'}
              </div>
              {isAuthenticated ? (
                <ul className="space-y-2.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('dashboard', true)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Dashboard
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('repos', true)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Repositories
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('jobs', true)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Jobs
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('diffs', true)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Code Diffs
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleLink('pull-requests', true)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Pull Requests
                    </button>
                  </li>
                </ul>
              ) : (
                <ul className="space-y-2.5">
                  <li>
                    <button
                      type="button"
                      onClick={loginWithGitHub}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Sign in with GitHub
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('pricing')}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Hobby / Open Source
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('pricing')}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Pro Developer Plan
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('pricing')}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors cursor-pointer"
                    >
                      Team &amp; Enterprise
                    </button>
                  </li>
                </ul>
              )}
            </div>

            {/* Column 3: Verification Architecture */}
            <div className="space-y-3.5 col-span-2 sm:col-span-1">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#16191C]">
                Architecture
              </div>
              <ul className="space-y-2.5">
                {[
                  { target: 'workflow', label: 'AST Context Indexing' },
                  { target: 'security', label: 'Isolated Test Runners' },
                  { target: 'security', label: 'Branch-Only Write Scope' },
                  { target: 'about', label: '@autopr PR Comment Loop' },
                  { target: 'pricing', label: 'Per-Job Spend Limits' },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(item.target)}
                      className="text-sm text-[#525A65] hover:text-[#1A73E8] transition-colors text-left cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Smooth Back-to-Top Row */}
        <div className="mt-10 pt-6 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6B7280]">
          <div>
            &copy; {CURRENT_YEAR} AutoPR. Autonomous Pull Request Delivery.
          </div>

          <button
            type="button"
            onClick={() => scrollToTop(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-medium text-[#16191C] transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5 text-[#1A73E8]" />
          </button>
        </div>
      </div>
    </footer>
  );
}
