import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

export default function LandingView() {
  const {
    navigateTo,
    isAuthenticated,
    user,
    loginWithGitHub,
    pullRequests,
    loadRepos,
  } = useApp();
  const [billingCycle, setBillingCycle] = useState('monthly');
  const sectionRef = useRef(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return undefined;
    const targets = root.querySelectorAll('[data-reveal]');
    if (targets.length === 0) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleConnectGitHub = () => {
    if (isAuthenticated && user?.github_connected !== false) {
      loadRepos();
      navigateTo('repos');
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
    <section ref={sectionRef} className="page-view space-y-24">
      {/* HERO SECTION */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[38rem] max-w-[95vw] h-72 z-0"
        >
          <div className="hero-bg-glow w-full h-full rounded-full" />
        </div>

        <div className="relative z-10 text-center max-w-4xl mx-auto pt-6 pb-2 space-y-6">
          {/* Live Pill */}
          <div className="hero-enter hero-delay-1 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#11141D] border border-[#1F2432] text-xs font-medium text-[#94A3B8]">
            <span className="status-dot-pulse w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>DRF Backend + Grok API Connected</span>
            <span className="text-[#1F2432]">|</span>
            <button
              onClick={() => handleProtectedNav('repos')}
              className="text-[#F43F5E] hover:underline font-semibold flex items-center gap-1"
            >
              Browse Repositories →
            </button>
          </div>

          {/* Hero Headline */}
          <h1 className="hero-enter hero-delay-2 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#F8FAFC] tracking-tight leading-[1.12] font-['Plus_Jakarta_Sans']">
            The Autonomous AI Developer for Your{' '}
            <span className="hero-gradient-shimmer text-transparent bg-clip-text">
              GitHub Issues
            </span>
          </h1>

          <p className="hero-enter hero-delay-3 text-lg sm:text-xl text-[#94A3B8] max-w-2xl mx-auto leading-relaxed font-normal">
            Pick an open issue or describe a task in plain English. AutoPR clones your repository, reads the codebase with the <strong className="text-white">Grok API</strong>, executes tests inside an isolated <strong className="text-white">Docker sandbox</strong>, retries on failure, and delivers verified Pull Requests.
          </p>

          {/* CTA Action Cluster */}
          <div className="hero-enter hero-delay-4 flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <button
              onClick={handleConnectGitHub}
              className="btn-saas hero-btn-primary w-full sm:w-auto px-6 py-3 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-xl text-sm font-bold shadow-lg gap-2.5"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"></path>
              </svg>
              <span>{isAuthenticated ? 'Go to Connected Repositories' : 'Connect GitHub Repository'}</span>
            </button>

            <button
              onClick={() => handleProtectedNav('job-detail')}
              className="btn-saas hero-btn-outline w-full sm:w-auto px-6 py-3 bg-[#11141D] hover:bg-[#1A1F2E] text-white border border-[#1F2432] rounded-xl text-sm font-semibold gap-2"
            >
              <svg className="w-4 h-4 text-[#F43F5E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <polygon points="10 8 16 12 10 16 10 8"></polygon>
              </svg>
              <span>View Live Runner Console</span>
            </button>
          </div>

          {/* Technical Trust Badges */}
          <div className="hero-enter hero-delay-5 pt-6 flex flex-wrap items-center justify-center gap-6 text-xs text-[#94A3B8] font-mono">
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span>Django REST Framework Backend</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span>Ephemeral Docker Sandbox</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span>xAI Grok Code Engine</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span>Comment-to-PR Auto Updates</span>
            </div>
          </div>
        </div>
      </div>

      {/* INTERACTIVE HOMEPAGE DEMO WIDGET */}
      <div data-reveal className="reveal-section glass-card rounded-2xl border border-[#1F2432] overflow-hidden shadow-2xl">
        <div className="bg-[#11141D] px-4 py-3 border-b border-[#1F2432] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-500/70"></span>
              <span className="w-3 h-3 rounded-full bg-amber-500/70"></span>
              <span className="w-3 h-3 rounded-full bg-emerald-500/70"></span>
            </div>
            <span className="text-xs font-mono text-[#94A3B8] ml-2">autopr-engine://live-sandbox-pipeline</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              TESTS PASSING
            </span>
            <span className="text-xs font-mono text-[#94A3B8]">Cost: $0.042</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#1F2432]">
          {/* Left: Task & Grok Reasoning */}
          <div className="lg:col-span-4 p-5 space-y-4 bg-[#11141D]/40">
            <div>
              <span className="text-[11px] font-mono font-bold text-[#F43F5E] uppercase">Trigger: GitHub Issue #48</span>
              <h3 className="font-bold text-sm text-[#F8FAFC] mt-1 font-['Plus_Jakarta_Sans']">
                Fix login redirect after OTP verification
              </h3>
              <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                When SMS verification succeeds, callback redirects to undefined path causing 404 in production.
              </p>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="p-2 rounded bg-[#11141D] border border-[#1F2432] flex items-center justify-between">
                <span className="text-[#94A3B8]">1. Repo Clone</span>
                <span className="text-emerald-400">7f8a91b (clean)</span>
              </div>
              <div className="p-2 rounded bg-[#11141D] border border-[#1F2432] flex items-center justify-between">
                <span className="text-[#94A3B8]">2. Grok Code Model</span>
                <span className="text-slate-200">grok-build-0.1</span>
              </div>
              <div className="p-2 rounded bg-[#11141D] border border-[#1F2432] flex items-center justify-between">
                <span className="text-[#94A3B8]">3. Docker Sandbox</span>
                <span className="text-emerald-400">python:3.11-slim</span>
              </div>
              <div className="p-2 rounded bg-[#11141D] border border-[#1F2432] flex items-center justify-between">
                <span className="text-[#94A3B8]">4. Test Feedback Loop</span>
                <span className="text-emerald-400">1st Attempt Passed</span>
              </div>
            </div>

            <div className="pt-2">
              {latestPr ? (
                <a
                  href={latestPr.url}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full btn-saas py-2 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 text-[#F43F5E] border border-[#F43F5E]/30 rounded-lg text-xs font-bold gap-2"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M15 7h3a5 5 0 0 1 5 5 5 5 0 0 1-5 5h-3m-6 0H6a5 5 0 0 1-5-5 5 5 0 0 1 5-5h3"></path>
                    <line x1="8" y1="12" x2="16" y2="12"></line>
                  </svg>
                  <span>Inspect Pull Request #{latestPr.pr_number}</span>
                </a>
              ) : (
                <button
                  onClick={() => handleProtectedNav('jobs')}
                  className="w-full btn-saas py-2 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 text-[#F43F5E] border border-[#F43F5E]/30 rounded-lg text-xs font-bold gap-2"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M15 7h3a5 5 0 0 1 5 5 5 5 0 0 1-5 5h-3m-6 0H6a5 5 0 0 1-5-5 5 5 0 0 1 5-5h3"></path>
                    <line x1="8" y1="12" x2="16" y2="12"></line>
                  </svg>
                  <span>Inspect Generated Pull Requests</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Live Code Diff Output */}
          <div className="lg:col-span-8 p-5 bg-[#0A0C11] font-mono text-xs overflow-x-auto space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#1F2432]">
              <span className="text-slate-300 font-bold">src/auth/views.py (Unified Diff)</span>
              <span className="text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-bold">
                +5 / -2 lines
              </span>
            </div>
            <div className="space-y-0.5 leading-relaxed">
              <div className="diff-line-meta px-2 py-0.5">@@ -84,7 +84,10 @@ def verify_otp(request):</div>
              <div className="text-[#94A3B8] px-2 py-0.5">&nbsp; if not session.get('otp_valid'):</div>
              <div className="diff-line-del px-2 py-0.5">- &nbsp; &nbsp; return redirect(request.GET.get('next'))</div>
              <div className="diff-line-del px-2 py-0.5">- &nbsp; &nbsp; raise Http400("Session expired")</div>
              <div className="diff-line-add px-2 py-0.5">+ &nbsp; &nbsp; safe_next = validate_safe_url(request.GET.get('next'))</div>
              <div className="diff-line-add px-2 py-0.5">+ &nbsp; &nbsp; if not safe_next:</div>
              <div className="diff-line-add px-2 py-0.5">+ &nbsp; &nbsp; &nbsp; &nbsp; safe_next = reverse('dashboard')</div>
              <div className="diff-line-add px-2 py-0.5">+ &nbsp; &nbsp; messages.success(request, "OTP Verified successfully.")</div>
              <div className="diff-line-add px-2 py-0.5">+ &nbsp; &nbsp; return HttpResponseRedirect(safe_next)</div>
              <div className="text-[#94A3B8] px-2 py-0.5">&nbsp; return render(request, 'auth/verify.html')</div>
            </div>

            {/* Terminal test proof */}
            <div className="mt-4 p-3 rounded-lg bg-[#11141D] border border-[#1F2432] text-[11px] space-y-1">
              <div className="text-slate-400">$ pytest tests/test_auth.py -k test_otp_redirect</div>
              <div className="text-emerald-400 font-bold">tests/test_auth.py::test_otp_redirect_safe_fallback PASSED [100%]</div>
              <div className="text-emerald-400 font-bold">tests/test_auth.py::test_otp_redirect_custom_next PASSED [100%]</div>
              <div className="text-[#94A3B8]">==================== 4 passed in 1.42s ====================</div>
            </div>
          </div>
        </div>
      </div>

      {/* 5-STAGE ARCHITECTURE FLOW */}
      <div data-reveal className="reveal-section space-y-12">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <span className="text-xs font-mono font-bold uppercase text-[#F43F5E] tracking-wider">End-to-End Workflow</span>
          <h2 className="text-3xl font-bold text-[#F8FAFC] font-['Plus_Jakarta_Sans']">How AutoPR Operates</h2>
          <p className="text-sm text-[#94A3B8]">A closed-loop engineering system: from initial issue ingestion to iterative sandbox verification and PR delivery.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="glass-card p-5 rounded-xl border border-[#1F2432] space-y-3">
            <div className="w-8 h-8 rounded-lg bg-[#161A26] border border-[#1F2432] flex items-center justify-center font-mono font-bold text-sm text-[#F43F5E]">
              01
            </div>
            <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">Issue or Prompt</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Select an open GitHub issue or describe custom instructions in plain English with specific test criteria.
            </p>
          </div>

          <div className="glass-card p-5 rounded-xl border border-[#1F2432] space-y-3">
            <div className="w-8 h-8 rounded-lg bg-[#161A26] border border-[#1F2432] flex items-center justify-center font-mono font-bold text-sm text-[#F43F5E]">
              02
            </div>
            <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">Grok Code Synthesis</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              AutoPR indexes your codebase AST, queries the Grok API with file context, and synthesizes a minimal diff patch.
            </p>
          </div>

          <div className="glass-card p-5 rounded-xl border border-[#1F2432] space-y-3">
            <div className="w-8 h-8 rounded-lg bg-[#161A26] border border-[#1F2432] flex items-center justify-center font-mono font-bold text-sm text-[#F43F5E]">
              03
            </div>
            <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">Docker Sandbox</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              A secure, ephemeral Docker container executes tests (`pytest`, `npm test`) against the patch in strict isolation.
            </p>
          </div>

          <div className="glass-card p-5 rounded-xl border border-[#1F2432] space-y-3">
            <div className="w-8 h-8 rounded-lg bg-[#161A26] border border-[#1F2432] flex items-center justify-center font-mono font-bold text-sm text-[#F43F5E]">
              04
            </div>
            <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">Test-Driven Retries</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              If tests fail, the AI extracts the error trace, refines the code, and re-runs until all tests greenlight.
            </p>
          </div>

          <div className="glass-card p-5 rounded-xl border border-[#1F2432] space-y-3">
            <div className="w-8 h-8 rounded-lg bg-[#161A26] border border-[#1F2432] flex items-center justify-center font-mono font-bold text-sm text-[#F43F5E]">
              05
            </div>
            <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">PR & Review Updates</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              AutoPR opens the Pull Request. Leave review comments on GitHub to have the agent update its code automatically!
            </p>
          </div>
        </div>
      </div>

      {/* DOCKER SANDBOX SECURITY */}
      <div data-reveal className="reveal-section glass-card p-8 rounded-2xl border border-[#1F2432] grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#11141D] border border-[#1F2432] text-xs font-mono text-emerald-400">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <span>SECURITY FIRST ENGINEERING</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white font-['Plus_Jakarta_Sans']">
            Isolated Docker Sandboxes with Zero Code Leakage
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Every test run is executed inside a fresh, disposable Linux container with disabled external network egress. Your source code and database secrets never persist outside the job execution lifecycle.
          </p>
          <ul className="space-y-2.5 text-xs text-slate-300 font-mono">
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Read-only repository access during inference</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Hardware-enforced memory and CPU limits per container</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Audit logs and dollar expenditure tracking per PR</span>
            </li>
          </ul>
        </div>

        <div className="bg-[#0A0C11] p-5 rounded-xl border border-[#1F2432] font-mono text-xs space-y-3">
          <div className="flex items-center justify-between text-[#94A3B8] border-b border-[#1F2432] pb-2">
            <span>docker-security-profile.json</span>
            <span className="text-emerald-400">ENFORCED</span>
          </div>
          <pre className="text-slate-300 text-[11px] leading-relaxed"><code>{`{
  "sandbox_type": "docker_ephemeral",
  "network_egress": "blocked_during_tests",
  "execution_timeout_seconds": 180,
  "memory_limit": "2048m",
  "max_llm_retry_attempts": 3,
  "git_write_scope": "branch_only",
  "allowed_actions": ["pytest", "npm_test", "git_commit_pr"]
}`}</code></pre>
        </div>
      </div>

      {/* SAAS PRICING MATRIX */}
      <div data-reveal className="reveal-section space-y-10">
        <div className="text-center space-y-3 max-w-xl mx-auto">
          <span className="text-xs font-mono font-bold uppercase text-[#F43F5E] tracking-wider">Predictable Pricing</span>
          <h2 className="text-3xl font-bold text-white font-['Plus_Jakarta_Sans']">Transparent Plans for Every Team</h2>
          <p className="text-sm text-[#94A3B8]">Pay only for what your engineering team uses, with strict budget limits on every job.</p>

          <div className="inline-flex items-center p-1 rounded-lg bg-[#11141D] border border-[#1F2432] text-xs font-mono">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`px-3 py-1 rounded-md transition-colors ${billingCycle === 'monthly' ? 'bg-[#F43F5E] text-white font-bold' : 'text-[#94A3B8] hover:text-white'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle('annual')}
              className={`px-3 py-1 rounded-md transition-colors ${billingCycle === 'annual' ? 'bg-[#F43F5E] text-white font-bold' : 'text-[#94A3B8] hover:text-white'}`}
            >
              Annual (20% Off)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Plan 1 */}
          <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-lg text-white font-['Plus_Jakarta_Sans']">Hobby / Open Source</h3>
                <p className="text-xs text-[#94A3B8] mt-1">For independent developers & open source maintainers.</p>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-white font-['Plus_Jakarta_Sans']">$0</span>
                <span className="text-xs text-[#94A3B8]">/ forever</span>
              </div>
              <ul className="space-y-2.5 text-xs text-[#94A3B8]">
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>10 PRs per month</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Bring Your Own Grok API Key</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Standard Docker Sandbox Runner</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Community Discord Support</span>
                </li>
              </ul>
            </div>
            <button
              onClick={() => handleProtectedNav('repos')}
              className="w-full btn-saas py-2.5 bg-[#11141D] hover:bg-[#1A1F2E] text-white border border-[#1F2432] rounded-xl text-xs font-bold"
            >
              Start Free
            </button>
          </div>

          {/* Plan 2 */}
          <div className="glass-card p-6 rounded-2xl border-2 border-[#F43F5E] space-y-6 flex flex-col justify-between relative shadow-xl">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#F43F5E] text-white text-[10px] font-mono uppercase font-extrabold px-3 py-0.5 rounded-full shadow-sm">
              MOST POPULAR
            </span>
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-lg text-white font-['Plus_Jakarta_Sans']">Pro Developer</h3>
                <p className="text-xs text-[#94A3B8] mt-1">For active software engineers shipping daily features.</p>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-white font-['Plus_Jakarta_Sans']">
                  {billingCycle === 'annual' ? '$23' : '$29'}
                </span>
                <span className="text-xs text-[#94A3B8]">/ month</span>
              </div>
              <ul className="space-y-2.5 text-xs text-[#94A3B8]">
                <li className="flex items-center gap-2 text-slate-300 font-semibold">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>100 Autonomous PRs per month</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Hosted Grok-3 & Grok Code Access</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300 font-semibold">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>PR Review Comment Auto-Fixes</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>3 Concurrent Sandbox Workers</span>
                </li>
              </ul>
            </div>
            <button
              onClick={() => handleProtectedNav('repos')}
              className="w-full btn-saas py-2.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-xl text-xs font-bold shadow-md"
            >
              Deploy Pro Plan
            </button>
          </div>

          {/* Plan 3 */}
          <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-lg text-white font-['Plus_Jakarta_Sans']">Team & Enterprise</h3>
                <p className="text-xs text-[#94A3B8] mt-1">For organizations requiring private VPC sandboxes.</p>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-white font-['Plus_Jakarta_Sans']">
                  {billingCycle === 'annual' ? '$79' : '$99'}
                </span>
                <span className="text-xs text-[#94A3B8]">/ month</span>
              </div>
              <ul className="space-y-2.5 text-xs text-[#94A3B8]">
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Unlimited PR Deliveries</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Self-Hosted Docker Runners</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Slack & Discord Alert Webhooks</span>
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  <span>Dedicated Django Cluster SLA</span>
                </li>
              </ul>
            </div>
            <button
              onClick={() => handleProtectedNav('settings')}
              className="w-full btn-saas py-2.5 bg-[#11141D] hover:bg-[#1A1F2E] text-white border border-[#1F2432] rounded-xl text-xs font-bold"
            >
              Contact Enterprise
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
