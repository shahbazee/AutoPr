import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Folder,
  GitPullRequest,
  LayoutGrid,
  Pause,
  Play,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useScrollReveal } from '../utils/scrollReveal';

const HERO_MOCKUP_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid, active: true },
  { id: 'repos', label: 'Repositories (4)', icon: Folder, active: false },
  { id: 'task', label: 'Create AI Task', icon: Zap, active: false },
  { id: 'prs', label: 'Pull Requests', icon: GitPullRequest, active: false },
];

const HERO_INSPECTOR_ROWS = [
  { label: 'Repository', value: 'acme/core-api', accent: false },
  { label: 'Target Branch', value: 'main', accent: false },
  { label: 'Sandbox Image', value: 'node:20-slim', accent: false },
  { label: 'Checks', value: 'Lint, Typecheck, Jest passed', accent: true },
];

const PIPELINE_STEPS = [
  {
    id: 'ast',
    label: 'Step 01 • Context',
    title: 'Repository AST & Issue',
    summary: 'Clones 7f8a91b and indexes src/auth/views.py alongside Issue #48 reproduction trace.',
    metric: 'Clean checkout',
  },
  {
    id: 'patch',
    label: 'Step 02 • Synthesis',
    title: 'Grok Minimal Diff Patch',
    summary: 'Generates validate_safe_url fallback on OTP callback without altering unrelated handlers.',
    metric: '+5 / -2 lines',
  },
  {
    id: 'tests',
    label: 'Step 03 • Sandbox',
    title: 'Docker Test Verification',
    summary: 'Executes pytest inside python:3.11-slim with egress blocked. All 4 assertions pass.',
    metric: '1st Attempt Passed',
  },
];

const SECURITY_CLAIMS = [
  {
    key: 'sandbox_type',
    label: 'Ephemeral Docker Linux container per job',
  },
  {
    key: 'network_egress',
    label: 'External network egress blocked during tests',
  },
  {
    key: 'memory_limit',
    label: 'Hardware-enforced 2048MB memory & CPU limits',
  },
  {
    key: 'git_write_scope',
    label: 'Branch-only Git write scope with read-only inference',
  },
  {
    key: 'max_llm_retry_attempts',
    label: 'Itemized token & retry audit trail per Pull Request',
  },
];

const SECURITY_PROFILE_LINES = [
  { key: 'open', text: '{' },
  { key: 'sandbox_type', text: '  "sandbox_type": "docker_ephemeral",' },
  { key: 'network_egress', text: '  "network_egress": "blocked_during_tests",' },
  { key: 'timeout', text: '  "execution_timeout_seconds": 180,' },
  { key: 'memory_limit', text: '  "memory_limit": "2048m",' },
  { key: 'max_llm_retry_attempts', text: '  "max_llm_retry_attempts": 3,' },
  { key: 'git_write_scope', text: '  "git_write_scope": "branch_only",' },
  { key: 'allowed', text: '  "allowed_actions": ["pytest", "npm_test", "git_commit_pr"]' },
  { key: 'close', text: '}' },
];

const SOURCE_PILLS = [
  'src/auth/views.py',
  'validate_safe_url()',
  'python:3.11-slim',
  '4 passed in 1.42s',
  '1st Attempt Passed',
  '$0.042 Total Cost',
];

export default function LandingView() {
  const {
    navigateTo,
    scrollToSection,
    isAuthenticated,
    user,
    loginWithGitHub,
    pullRequests,
    loadRepos,
    setIsCustomTaskModalOpen,
  } = useApp();

  const rootRef = useRef(null);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [selectedDemoStep, setSelectedDemoStep] = useState('ast');
  const [autoPlayDemo, setAutoPlayDemo] = useState(true);
  const [activeSecurityKey, setActiveSecurityKey] = useState('network_egress');

  useScrollReveal(rootRef, 'landing');

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !autoPlayDemo
    ) {
      return undefined;
    }
    const order = ['ast', 'patch', 'tests'];
    const timer = setInterval(() => {
      setSelectedDemoStep((prev) => {
        const idx = order.indexOf(prev);
        return order[(idx + 1) % order.length];
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPlayDemo]);

  const handleConnectGitHub = () => {
    if (isAuthenticated && user?.github_connected !== false) {
      loadRepos();
      navigateTo('dashboard');
      return;
    }
    loginWithGitHub();
  };

  const handleProtectedNav = (viewId) => {
    if (!isAuthenticated) {
      loginWithGitHub();
      return;
    }
    navigateTo(viewId);
  };

  const latestPr = pullRequests[0] || null;

  return (
    <div ref={rootRef} className="page-view">
      {/* HERO SECTION WITH FORGE SKY-BLUE ATMOSPHERIC WASH */}
      <section id="hero" className="forge-hero-wash pt-16 pb-16 sm:pt-24 sm:pb-24">
        <div
          aria-hidden="true"
          className="forge-hero-aura pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-[860px] h-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(44,137,252,0.18),transparent)] blur-3xl"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            {/* Editorial Serif Headline with Staggered Reveal */}
            <h1
              aria-label="Your autonomous PR engineer without the backlog"
              className="forge-hero-display text-[38px] sm:text-[54px] lg:text-[64px] font-medium text-[#16191C]"
            >
              <span className="inline-flex flex-wrap items-center justify-center gap-x-[0.24em]">
                {['Your', 'autonomous', 'PR', 'engineer'].map((word, idx) => (
                  <span key={word} className="inline-block overflow-clip pb-1">
                    <span
                      className="forge-hero-word"
                      style={{ '--word-index': idx }}
                    >
                      {word}
                    </span>
                  </span>
                ))}
              </span>
              <br />
              <span className="inline-block overflow-clip pb-2 mt-1">
                <span className="forge-hero-gradient-text inline-block font-medium">
                  without the backlog
                </span>
              </span>
            </h1>

            <p className="hero-enter hero-delay-2 mt-5 text-[15px] sm:text-[17px] text-[#475569] max-w-xl mx-auto leading-[1.65]">
              Turn GitHub issues into tested code changes and ready-to-merge Pull Requests automatically—inside isolated Docker sandboxes.
            </p>

            {/* Inline Project Capability Strip */}
            <div className="hero-enter hero-delay-3 mt-7 flex flex-wrap items-center justify-center gap-y-2.5 gap-x-5 text-[13.5px] font-medium text-[#1E293B]">
              <div className="inline-flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#004AC6] shrink-0" strokeWidth={2} />
                <span>Isolated Docker sandboxes</span>
              </div>
              <span className="hidden sm:inline-block h-4 w-px bg-[#C7D7ED]" aria-hidden="true" />
              <div className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#004AC6] shrink-0" strokeWidth={2} />
                <span>Automated test verification</span>
              </div>
              <span className="hidden sm:inline-block h-4 w-px bg-[#C7D7ED]" aria-hidden="true" />
              <div className="inline-flex items-center gap-2">
                <GitPullRequest className="w-4 h-4 text-[#004AC6] shrink-0" strokeWidth={2} />
                <span>Ready-to-merge GitHub PRs</span>
              </div>
            </div>

            {/* Primary & Secondary CTAs (Kept as existing project buttons) */}
            <div className="hero-enter hero-delay-4 mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleConnectGitHub}
                className="btn-forge btn-forge-primary w-full sm:w-auto px-7 py-3.5 rounded-full text-sm gap-2.5"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
                <span>{isAuthenticated ? 'Open Workspace Dashboard' : 'Connect GitHub Repository'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  isAuthenticated ? navigateTo('dashboard') : scrollToSection('workflow')
                }
                className="btn-forge btn-forge-secondary w-full sm:w-auto px-7 py-3.5 rounded-full text-sm gap-2"
              >
                <Play className="w-4 h-4 text-[#2C89FC] fill-[#2C89FC]/15" />
                <span>
                  {isAuthenticated ? 'Explore Analytics Dashboard' : 'See How It Works'}
                </span>
              </button>
            </div>
          </div>

          {/* PRODUCT DASHBOARD PREVIEW MOCKUP */}
          <div className="hero-enter hero-delay-4 max-w-5xl mx-auto mt-12 sm:mt-14">
            <div className="bg-[#16191C] rounded-2xl sm:rounded-[20px] border border-[#272B30] shadow-[0_28px_68px_-20px_rgba(22,25,28,0.36)] overflow-hidden">
              {/* Top Browser Chrome */}
              <div className="px-4 sm:px-5 py-3 border-b border-[#272B30] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#374151]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4B5563]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6B7280]" />
                  </div>
                  <span className="font-mono text-[11px] sm:text-xs text-[#9CA3AF] truncate">
                    autopr.dev/workspace/acme-core-api
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#2C89FC]/15 text-[#93C5FD] border border-[#2C89FC]/30 whitespace-nowrap shrink-0">
                  Docker Sandbox Active
                </span>
              </div>

              {/* 3-Column Workspace Preview */}
              <div className="p-3.5 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Left Sidebar: Navigation */}
                <aside className="order-2 lg:order-1 lg:col-span-3 bg-[#1B1F23] border border-[#2A2F36] rounded-xl p-3.5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-mono font-semibold tracking-wider text-[#9CA3AF] uppercase">
                        Navigation
                      </span>
                      <span className="text-[11px] font-mono text-[#60A5FA]">
                        v1.4
                      </span>
                    </div>
                    <div className="space-y-1">
                      {HERO_MOCKUP_NAV.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.id}
                            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 ${
                              item.active
                                ? 'bg-[#2C89FC]/18 text-white border border-[#2C89FC]/35'
                                : 'text-[#9CA3AF] border border-transparent'
                            }`}
                          >
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                item.active ? 'text-[#60A5FA]' : 'text-[#6B7280]'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#16191C] border border-[#2A2F36] space-y-0.5">
                    <div className="text-[10px] font-medium text-[#9CA3AF]">
                      GitHub OAuth
                    </div>
                    <div className="text-xs font-mono text-[#60A5FA] truncate">
                      Connected as @elena-dev
                    </div>
                  </div>
                </aside>

                {/* Center White Panel: Active Job & Terminal Proof */}
                <div className="order-1 lg:order-2 lg:col-span-6 bg-white rounded-xl p-4 sm:p-5 text-[#16191C] flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-mono text-[#525A65] shrink-0">
                        Issue #142
                      </span>
                      <span className="font-semibold text-sm sm:text-[15px] text-[#16191C] truncate">
                        Add rate-limit middleware
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/25 whitespace-nowrap shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2C89FC]" />
                      PR #418 Open
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                      <div className="text-[11px] text-[#525A65]">Files Changed</div>
                      <div className="text-sm sm:text-base font-bold text-[#16191C] mt-0.5">
                        4 files
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                      <div className="text-[11px] text-[#525A65]">Docker Tests</div>
                      <div className="text-sm sm:text-base font-bold text-[#2C89FC] mt-0.5 tabular-nums">
                        14 / 14
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                      <div className="text-[11px] text-[#525A65]">Runtime</div>
                      <div className="text-sm sm:text-base font-bold text-[#16191C] mt-0.5 tabular-nums">
                        4.2s
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#16191C] rounded-xl p-3.5 sm:p-4 border border-[#272B30] font-mono text-[11px] sm:text-xs space-y-1.5 overflow-x-auto">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#9CA3AF]">
                        docker run --rm autopr/runner:node20
                      </span>
                      <span className="text-[#60A5FA] font-semibold shrink-0">
                        PASS
                      </span>
                    </div>
                    <div className="text-[#D1D5DB]">
                      + src/middleware/rateLimit.ts (68 lines)
                    </div>
                    <div className="text-[#D1D5DB]">
                      + tests/rateLimit.spec.ts (42 lines)
                    </div>
                    <div className="text-[#93C5FD] pt-0.5">
                      Pushed branch feat/rate-limit-middleware -&gt; PR #418
                    </div>
                  </div>
                </div>

                {/* Right Sidebar: Task Inspector */}
                <aside className="order-3 lg:col-span-3 bg-[#1B1F23] border border-[#2A2F36] rounded-xl p-4 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="text-[10px] font-mono font-semibold tracking-wider text-[#9CA3AF] uppercase">
                      Task Inspector
                    </div>
                    <div className="divide-y divide-[#2A2F36] text-xs">
                      {HERO_INSPECTOR_ROWS.map((row) => (
                        <div key={row.label} className="py-2 first:pt-0 space-y-0.5">
                          <div className="text-[11px] text-[#9CA3AF]">{row.label}</div>
                          <div
                            className={`font-mono text-[11.5px] break-words ${
                              row.accent ? 'text-[#93C5FD]' : 'text-white'
                            }`}
                          >
                            {row.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#2A2F36] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#D1D5DB]">Ready for review</span>
                    <CheckCircle2 className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24 pt-12 sm:pt-16">
        {/* LIVE GENERATED PR OUTPUT SHOWCASE */}
        <section data-reveal className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#16191C]">
                From issue to tested Pull Request
              </h2>
              <p className="text-sm text-[#525A65] mt-1">
                Every job clones the target branch, patches only minimal lines, and proves tests pass in Docker.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <button
                type="button"
                onClick={() => setAutoPlayDemo((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white hover:bg-[#F7F7F7] text-[#16191C] border border-[#E5E7EB] font-medium transition-colors cursor-pointer"
                title="Toggle automatic pipeline simulation"
              >
                {autoPlayDemo ? (
                  <Pause className="w-3 h-3 text-[#2C89FC]" />
                ) : (
                  <Play className="w-3 h-3 text-[#2C89FC]" />
                )}
                <span>{autoPlayDemo ? 'Auto-loop' : 'Paused'}</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                TESTS PASSING
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#F7F7F7] text-[#16191C] border border-[#E5E7EB] tabular-nums">
                Cost: $0.042
              </span>
            </div>
          </div>

          <div
            onMouseEnter={() => setAutoPlayDemo(false)}
            className="forge-card forge-elevated-shadow p-5 sm:p-6 space-y-6"
          >
            {/* Issue Header Strip */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="px-2.5 py-1 rounded-lg bg-[#16191C] text-white text-xs font-mono font-semibold shrink-0">
                  Issue #48
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm sm:text-base text-[#16191C]">
                    Fix login redirect after OTP verification
                  </h3>
                  <p className="text-xs text-[#525A65] mt-0.5">
                    When SMS verification succeeds, callback redirects to an undefined path causing a 404.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-[#525A65] bg-[#F7F7F7] px-3 py-1 rounded-full border border-[#E5E7EB] shrink-0 self-start md:self-auto">
                autopr-engine://live-sandbox-pipeline
              </span>
            </div>

            {/* 3 Forge-Style Result Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PIPELINE_STEPS.map((step, idx) => {
                const isSelected = selectedDemoStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    style={{ '--stagger': idx }}
                    onClick={() => {
                      setAutoPlayDemo(false);
                      setSelectedDemoStep(step.id);
                    }}
                    className={`reveal-item forge-lift text-left p-4 rounded-xl transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#EBF4FF]/70 border-[1.5px] border-[#2C89FC] shadow-[0_12px_26px_-18px_rgba(44,137,252,0.55)]'
                        : 'bg-[#F7F7F7] border border-[#E5E7EB] hover:bg-[#EFEFEF]/70'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-[#2C89FC]">
                          {step.label}
                        </span>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-[#2C89FC] text-white flex items-center justify-center">
                            <Check className="w-3 h-3" strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-sm text-[#16191C]">{step.title}</div>
                      <p className="text-xs text-[#525A65] leading-relaxed">{step.summary}</p>
                    </div>
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono font-medium text-[#16191C] pt-2 border-t border-[#E5E7EB]/80">
                        {step.metric}
                      </div>
                      {isSelected && autoPlayDemo && (
                        <div className="h-[2px] w-full rounded-full bg-[#2C89FC]/15 overflow-hidden">
                          <div className="h-full w-full bg-[#2C89FC] forge-step-timer" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dark Charcoal #16191C Code Diff & Terminal Proof */}
            <div className="bg-[#16191C] rounded-2xl border border-[#272B30] overflow-hidden">
              <div className="bg-[#1E2226] px-4 py-2.5 border-b border-[#2A2F36] flex items-center justify-between gap-3 text-xs font-mono">
                <div className="flex items-center gap-2 text-white min-w-0">
                  <Code2 className="w-4 h-4 text-[#2C89FC] shrink-0" />
                  <span className="truncate">
                    {selectedDemoStep === 'ast'
                      ? 'repo://7f8a91b • Context Indexed (src/auth/views.py)'
                      : selectedDemoStep === 'tests'
                        ? 'docker://python:3.11-slim • pytest Verification'
                        : 'src/auth/views.py (Unified Diff)'}
                  </span>
                </div>
                <span className="text-[11px] text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/25 whitespace-nowrap shrink-0">
                  {selectedDemoStep === 'ast'
                    ? '3 files indexed'
                    : selectedDemoStep === 'tests'
                      ? '4 / 4 passed'
                      : '+5 / -2 lines'}
                </span>
              </div>

              <div key={selectedDemoStep} className="forge-dark-scroll forge-code-stream p-4 font-mono text-xs overflow-x-auto space-y-4">
                {selectedDemoStep === 'ast' && (
                  <div className="p-3.5 rounded-xl bg-[#1E2226] border border-[#2C89FC]/45 text-[11px] space-y-1.5">
                    <div className="text-[#93C5FD] font-semibold">
                      AST Context Retrieval • commit 7f8a91b
                    </div>
                    <div className="text-[#D1D5DB]">
                      • src/auth/views.py (lines 72–118: verify_otp, validate_safe_url)
                    </div>
                    <div className="text-[#D1D5DB]">
                      • src/auth/urls.py (named route &apos;dashboard&apos;)
                    </div>
                    <div className="text-[#D1D5DB]">
                      • tests/test_auth.py (existing OTP redirect assertions)
                    </div>
                  </div>
                )}

                <div
                  className={`space-y-0.5 leading-relaxed rounded-xl transition-colors ${
                    selectedDemoStep === 'patch' ? 'ring-1 ring-[#2C89FC]/45 p-2 bg-[#1B1F23]/60' : ''
                  }`}
                >
                  <div className="diff-line-meta px-2.5 py-0.5 rounded-sm">
                    @@ -84,7 +84,10 @@ def verify_otp(request):
                  </div>
                  <div className="text-[#9CA3AF] px-2.5 py-0.5">
                    &nbsp; if not session.get(&apos;otp_valid&apos;):
                  </div>
                  <div className="diff-line-del px-2.5 py-0.5 rounded-sm">
                    - &nbsp; &nbsp; return redirect(request.GET.get(&apos;next&apos;))
                  </div>
                  <div className="diff-line-del px-2.5 py-0.5 rounded-sm">
                    - &nbsp; &nbsp; raise Http400(&quot;Session expired&quot;)
                  </div>
                  <div className="diff-line-add px-2.5 py-0.5 rounded-sm">
                    + &nbsp; &nbsp; safe_next = validate_safe_url(request.GET.get(&apos;next&apos;))
                  </div>
                  <div className="diff-line-add px-2.5 py-0.5 rounded-sm">
                    + &nbsp; &nbsp; if not safe_next:
                  </div>
                  <div className="diff-line-add px-2.5 py-0.5 rounded-sm">
                    + &nbsp; &nbsp; &nbsp; &nbsp; safe_next = reverse(&apos;dashboard&apos;)
                  </div>
                  <div className="diff-line-add px-2.5 py-0.5 rounded-sm">
                    + &nbsp; &nbsp; messages.success(request, &quot;OTP Verified successfully.&quot;)
                  </div>
                  <div className="diff-line-add px-2.5 py-0.5 rounded-sm">
                    + &nbsp; &nbsp; return HttpResponseRedirect(safe_next)
                  </div>
                  <div className="text-[#9CA3AF] px-2.5 py-0.5">
                    &nbsp; return render(request, &apos;auth/verify.html&apos;)
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl bg-[#1E2226] text-[11px] space-y-1 transition-colors ${
                    selectedDemoStep === 'tests'
                      ? 'border border-[#2C89FC]/60'
                      : 'border border-[#2A2F36]'
                  }`}
                >
                  <div className="text-[#9CA3AF]">$ pytest tests/test_auth.py -k test_otp_redirect</div>
                  <div className="text-emerald-300 font-semibold">
                    tests/test_auth.py::test_otp_redirect_safe_fallback PASSED [100%]
                  </div>
                  <div className="text-emerald-300 font-semibold">
                    tests/test_auth.py::test_otp_redirect_custom_next PASSED [100%]
                  </div>
                  <div className="text-[#9CA3AF]">==================== 4 passed in 1.42s ====================</div>
                </div>
              </div>
            </div>

            {/* Source Lines & Action Footer */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#525A65]">
                  Verified signals from repository execution
                </div>
                <div className="flex flex-wrap gap-2">
                  {SOURCE_PILLS.map((pill, idx) => (
                    <span
                      key={pill}
                      style={{ '--stagger': idx }}
                      className="reveal-item px-3 py-1 rounded-full bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono text-[#16191C]"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {latestPr ? (
                  <a
                    href={latestPr.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
                  >
                    <span>Inspect PR #{latestPr.pr_number}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleProtectedNav('jobs')}
                    className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5"
                  >
                    <span>Inspect Generated PRs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    isAuthenticated ? setIsCustomTaskModalOpen(true) : loginWithGitHub()
                  }
                  className="btn-forge btn-forge-secondary px-4 py-2 rounded-xl text-xs"
                >
                  Run Custom Task
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* PROBLEM VS SOLUTION SPLIT CARDS */}
        <section data-reveal className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div style={{ '--stagger': 0 }} className="reveal-item forge-lift forge-card-dark p-8 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 text-[#9CA3AF] text-xs font-medium">
                The Problem
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-white leading-tight">
                The issue is clear. Context switching isn&apos;t.
              </h2>
              <p className="text-sm text-[#D1D5DB] leading-relaxed">
                Small bug fixes and review follow-ups sit in backlogs for days while engineers lose hours setting up branches, chasing test failures, and re-running CI.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-[#D1D5DB]">
              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                Manual branch setup &amp; environment drift
              </div>
              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                Unverified LLM snippets that break CI
              </div>
            </div>
          </div>

          <div style={{ '--stagger': 1 }} className="reveal-item forge-lift forge-sky-card p-8 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-white text-[#2C89FC] border border-[#2C89FC]/25 text-xs font-semibold">
                The AutoPR Solution
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#16191C] leading-tight">
                One workflow from issue URL to tested PR.
              </h2>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                AutoPR retrieves real files from your repo, generates minimal patches, iterates automatically on real test tracebacks inside Docker, and reacts to GitHub comments.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-[#16191C] font-medium">
              <div className="p-3.5 rounded-xl bg-white/90 border border-[#2C89FC]/20">
                Test-driven retries up to 3 attempts
              </div>
              <div className="p-3.5 rounded-xl bg-white/90 border border-[#2C89FC]/20">
                Comment <code className="font-mono text-[#2C89FC]">@autopr</code> for PR updates
              </div>
            </div>
          </div>
        </section>

        {/* WORKFLOW SECTION (#workflow) */}
        <section id="workflow" data-reveal className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-3xl font-bold tracking-[-0.025em] text-[#16191C]">
                How AutoPR operates
              </h2>
              <p className="text-sm text-[#525A65]">
                A closed-loop engineering pipeline from issue ingestion to sandbox verification and PR delivery.
              </p>
            </div>
            <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono text-[#525A65] bg-[#F7F7F7] px-3 py-1.5 rounded-full border border-[#E5E7EB]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2C89FC]" />
              <span>01 → 02 → 03 → 04 Closed Loop</span>
            </div>
          </div>

          <div className="relative">
            <div
              aria-hidden="true"
              className="hidden lg:block h-[2px] w-full bg-[#E5E7EB] rounded-full mb-4 overflow-hidden"
            >
              <div className="h-full w-40 bg-gradient-to-r from-transparent via-[#2C89FC] to-transparent forge-trace-beam" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <button
                type="button"
                style={{ '--stagger': 0 }}
                onClick={() => handleProtectedNav('repos')}
                className="reveal-item forge-lift forge-card-dark p-6 text-left flex flex-col justify-between gap-10 hover:bg-[#1F2328] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#9CA3AF]">01</span>
                  <span className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center group-hover:bg-[#2C89FC] transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-white">Issue or Prompt</h3>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    Select an open GitHub issue or describe instructions in plain English with clear acceptance criteria.
                  </p>
                </div>
              </button>

              <button
                type="button"
                style={{ '--stagger': 1 }}
                onClick={() => handleProtectedNav('new-job')}
                className="reveal-item forge-lift forge-card-muted p-6 text-left flex flex-col justify-between gap-10 hover:bg-[#EFEFEF] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#525A65]">02</span>
                  <span className="w-8 h-8 rounded-full bg-white border border-[#E5E7EB] text-[#16191C] flex items-center justify-center group-hover:border-[#2C89FC] group-hover:text-[#2C89FC] transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-[#16191C]">Grok AST Synthesis</h3>
                  <p className="text-xs text-[#525A65] leading-relaxed">
                    Retrieves relevant source files from your cloned repo and generates a minimal unified diff patch.
                  </p>
                </div>
              </button>

              <button
                type="button"
                style={{ '--stagger': 2 }}
                onClick={() => handleProtectedNav('job-detail')}
                className="reveal-item forge-lift forge-sky-card p-6 text-left flex flex-col justify-between gap-10 hover:border-[#2C89FC]/50 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#2C89FC] font-semibold">03</span>
                  <span className="w-8 h-8 rounded-full bg-white text-[#2C89FC] border border-[#2C89FC]/25 flex items-center justify-center group-hover:bg-[#2C89FC] group-hover:text-white transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-[#16191C]">Docker Test &amp; Retry</h3>
                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    Executes test suites inside a disposable container and automatically refines failed patches from stack traces.
                  </p>
                </div>
              </button>

              <button
                type="button"
                style={{ '--stagger': 3 }}
                onClick={() => handleProtectedNav('pull-requests')}
                className="reveal-item forge-lift forge-card-dark p-6 text-left flex flex-col justify-between gap-10 hover:bg-[#1F2328] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#9CA3AF]">04</span>
                  <span className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center group-hover:bg-[#2C89FC] transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-white">PR &amp; Comment Loops</h3>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    Pushes a clean branch and opens a Pull Request. Mention @autopr in PR comments to ship follow-up fixes.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* SECURITY SECTION (#security — Interactive Sandbox Spec Inspector) */}
        <section
          id="security"
          data-reveal
          className="forge-card-muted p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#16191C]">
                Same codebase. Zero code leakage.
              </h2>
              <p className="text-sm text-[#525A65] leading-relaxed">
                Every test run executes inside an isolated container with enforced resource caps and blocked external network egress. Hover or select any guardrail to inspect its runtime policy.
              </p>
            </div>

            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {SECURITY_CLAIMS.map((claim, idx) => {
                const isSelected = activeSecurityKey === claim.key;
                return (
                  <button
                    key={claim.key}
                    type="button"
                    style={{ '--stagger': idx }}
                    onMouseEnter={() => setActiveSecurityKey(claim.key)}
                    onClick={() => setActiveSecurityKey(claim.key)}
                    className={`reveal-item w-full text-left py-3 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#16191C] font-semibold shadow-2xs'
                        : 'text-[#16191C] font-medium hover:bg-white/60'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#2C89FC] text-white'
                            : 'bg-[#EBF4FF] text-[#2C89FC]'
                        }`}
                      >
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                      </span>
                      <span className="truncate sm:whitespace-normal">{claim.label}</span>
                    </span>
                    <span className="hidden sm:inline font-mono text-[10px] text-[#525A65] shrink-0">
                      {claim.key}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#525A65]">
              Source files and secrets never persist outside the ephemeral job execution lifecycle.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-[#16191C] p-5 sm:p-6 rounded-2xl border border-[#272B30] font-mono text-xs space-y-3 forge-elevated-shadow">
              <div className="flex items-center justify-between text-[#9CA3AF] border-b border-[#2A2F36] pb-3">
                <span>docker-security-profile.json</span>
                <span className="text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/25 text-[11px]">
                  ENFORCED
                </span>
              </div>
              <div className="forge-dark-scroll text-[#E5E7EB] text-[11px] sm:text-[12px] leading-relaxed overflow-x-auto space-y-0.5">
                {SECURITY_PROFILE_LINES.map((line) => {
                  const isHighlighted = activeSecurityKey === line.key;
                  return (
                    <div
                      key={line.key}
                      className={`px-2.5 py-0.5 rounded-sm whitespace-pre transition-colors duration-200 ${
                        isHighlighted
                          ? 'bg-[#2C89FC]/20 text-[#93C5FD] border-l-2 border-[#2C89FC]'
                          : 'border-l-2 border-transparent'
                      }`}
                    >
                      {line.text}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ABOUT US SECTION (#about — Linked from Homepage Navbar) */}
        <section id="about" data-reveal className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div style={{ '--stagger': 0 }} className="reveal-item lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#16191C]">
              <span className="w-2 h-2 rounded-full bg-[#2C89FC]"></span>
              <span>About AutoPR</span>
            </div>
            <h2 className="text-3xl font-bold tracking-[-0.025em] text-[#16191C] leading-tight">
              Built for engineering teams that verify before merging.
            </h2>
            <p className="text-sm text-[#525A65] leading-relaxed">
              AutoPR was designed around one principle: an AI coding agent should never open a Pull Request it hasn&apos;t tested. By combining AST codebase retrieval, Grok reasoning, Celery job orchestration, and isolated Docker sandboxes, we turn backlog issues into clean, reproducible diffs.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() =>
                  isAuthenticated ? navigateTo('dashboard') : handleConnectGitHub()
                }
                className="btn-forge btn-forge-secondary px-4 py-2 rounded-xl text-xs gap-1.5"
              >
                <span>
                  {isAuthenticated ? 'Open Live Dashboard' : 'Connect GitHub to Get Started'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div style={{ '--stagger': 1 }} className="reveal-item lg:col-span-7 forge-card forge-lift p-6 sm:p-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-[#E5E7EB] pb-5 text-xs">
              <div>
                <div className="text-[#525A65]">Backend Core</div>
                <div className="font-semibold text-[#16191C] mt-1">Django REST + Celery</div>
              </div>
              <div>
                <div className="text-[#525A65]">Code Intelligence</div>
                <div className="font-semibold text-[#16191C] mt-1">xAI Grok AST Engine</div>
              </div>
              <div>
                <div className="text-[#525A65]">Verification</div>
                <div className="font-semibold text-[#16191C] mt-1">Ephemeral Docker</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed text-[#525A65]">
              <div className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] space-y-1.5">
                <div className="font-semibold text-[#16191C]">Full Diff &amp; Cost Transparency</div>
                <p>
                  Every run records token usage, attempt outcomes, live terminal events, and multi-file patches inside your workspace.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] space-y-1.5">
                <div className="font-semibold text-[#16191C]">Human-in-the-Loop Reviews</div>
                <p>
                  Mention <code className="font-mono text-[#2C89FC]">@autopr</code> on any opened GitHub PR comment to trigger automated follow-up commits.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* PRICING SECTION (#pricing — Linked from Homepage Navbar) */}
        <section id="pricing" data-reveal className="space-y-10 pb-8">
          <div className="text-center space-y-4 max-w-xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#16191C]">
              Start with one repo. Scale your engineering team.
            </h2>
            <p className="text-sm text-[#525A65]">
              Pay only for verified execution with hard dollar caps on every autonomous job.
            </p>

            <div className="inline-flex items-center p-1 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-medium">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-[#16191C] text-white font-semibold'
                    : 'text-[#525A65] hover:text-[#16191C]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  billingCycle === 'annual'
                    ? 'bg-[#16191C] text-white font-semibold'
                    : 'text-[#525A65] hover:text-[#16191C]'
                }`}
              >
                Annual (20% Off)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* Starter / Hobby */}
            <div style={{ '--stagger': 0 }} className="reveal-item forge-lift forge-card p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div>
                  <h3 className="font-semibold text-lg text-[#16191C]">Hobby / Open Source</h3>
                  <p className="text-xs text-[#525A65] mt-1">
                    For independent developers and open source maintainers.
                  </p>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold text-[#16191C] tracking-[-0.03em] tabular-nums">
                    $0
                  </span>
                  <span className="text-xs text-[#525A65]">/ forever</span>
                </div>
                <ul className="space-y-2.5 text-xs text-[#525A65] pt-2 border-t border-[#E5E7EB]">
                  {[
                    '10 PRs per month',
                    'Bring Your Own Grok API Key',
                    'Standard Docker Sandbox Runner',
                    'Community Discord Support',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[#16191C]">
                      <Check className="w-3.5 h-3.5 text-[#2C89FC] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleProtectedNav('repos')}
                className="btn-forge btn-forge-secondary w-full py-2.5 rounded-xl text-xs"
              >
                Start Free
              </button>
            </div>

            {/* Featured Pro Tier */}
            <div style={{ '--stagger': 1 }} className="reveal-item forge-lift forge-card-featured p-6 sm:p-7 flex flex-col justify-between gap-6 relative">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-lg text-[#16191C]">Pro Developer</h3>
                  <span className="bg-white text-[#2C89FC] border border-[#2C89FC]/25 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                    Most popular
                  </span>
                </div>
                <p className="text-xs text-[#4B5563] -mt-3">
                  For active software engineers shipping daily features.
                </p>
                <div className="flex items-baseline gap-1.5">
                  <span
                    key={`pro-${billingCycle}`}
                    className="forge-price-pop text-4xl font-bold text-[#16191C] tracking-[-0.03em] tabular-nums"
                  >
                    {billingCycle === 'annual' ? '$23' : '$29'}
                  </span>
                  <span className="text-xs text-[#525A65]">/ month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-[#16191C] pt-2 border-t border-[#2C89FC]/15">
                  {[
                    '100 Autonomous PRs per month',
                    'Hosted Grok Code & Reasoning Access',
                    'PR Review Comment Auto-Fixes',
                    '3 Concurrent Sandbox Workers',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 font-medium">
                      <Check className="w-3.5 h-3.5 text-[#2C89FC] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleProtectedNav('billing')}
                className="btn-forge btn-forge-primary w-full py-2.5 rounded-xl text-xs"
              >
                Deploy Pro Plan
              </button>
            </div>

            {/* Team & Enterprise */}
            <div style={{ '--stagger': 2 }} className="reveal-item forge-lift forge-card p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div>
                  <h3 className="font-semibold text-lg text-[#16191C]">Team &amp; Enterprise</h3>
                  <p className="text-xs text-[#525A65] mt-1">
                    For organizations requiring private VPC sandboxes.
                  </p>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span
                    key={`team-${billingCycle}`}
                    className="forge-price-pop text-4xl font-bold text-[#16191C] tracking-[-0.03em] tabular-nums"
                  >
                    {billingCycle === 'annual' ? '$79' : '$99'}
                  </span>
                  <span className="text-xs text-[#525A65]">/ month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-[#525A65] pt-2 border-t border-[#E5E7EB]">
                  {[
                    'Unlimited PR Deliveries',
                    'Self-Hosted Docker Runners',
                    'Slack & Discord Alert Webhooks',
                    'Dedicated Django Cluster SLA',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[#16191C]">
                      <Check className="w-3.5 h-3.5 text-[#2C89FC] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleProtectedNav('settings')}
                className="btn-forge btn-forge-secondary w-full py-2.5 rounded-xl text-xs"
              >
                Contact Enterprise
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
