import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import Lenis from 'lenis';
import {
  ApiError,
  cancelJob as apiCancelJob,
  clearAuthSession,
  createJob as apiCreateJob,
  disconnectGitHub as apiDisconnectGitHub,
  fetchAnalytics,
  fetchBillingUsage,
  fetchHealth,
  fetchJob,
  fetchJobCost,
  fetchJobDiff,
  fetchJobEvents,
  fetchJobs,
  fetchMe,
  fetchPRComments,
  fetchPullRequest,
  fetchPullRequests,
  fetchBillingBalance,
  fetchRepoIssues,
  fetchRepos,
  getAccessToken,
  getGitHubLoginUrl,
  getStoredUsername,
  saveAuthSession,
  setAuthExpiredHandler,
  streamJob,
  syncPullRequests as apiSyncPullRequests,
  syncRepos as apiSyncRepos,
  toggleRepoActive as apiToggleRepoActive,
} from '../api/client';
import { formatCleanFailureMessage } from '../utils/errorSummary';

const AppContext = createContext();

export const ACTIVE_JOB_STATUSES = new Set([
  'queued',
  'cloning',
  'analyzing',
  'coding',
  'testing',
  'retrying',
  'pushing',
]);

export const TERMINAL_JOB_STATUSES = new Set([
  'pr_opened',
  'done',
  'failed',
  'cancelled',
]);

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Not yet synced';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
}

function getStageFromStatus(status, events = []) {
  switch (status) {
    case 'queued':
    case 'cloning':
      return 1;
    case 'analyzing':
      return 2;
    case 'coding':
    case 'retrying':
      return 3;
    case 'testing':
      return 4;
    case 'pushing':
      return 5;
    case 'pr_opened':
    case 'done':
      return 6;
    case 'failed':
    case 'cancelled': {
      let maxStage = 1;
      for (const ev of events) {
        const step = (ev.step || '').toLowerCase();
        if (step === 'analyzing') maxStage = Math.max(maxStage, 2);
        else if (step === 'coding' || step === 'retrying') maxStage = Math.max(maxStage, 3);
        else if (step === 'testing') maxStage = Math.max(maxStage, 4);
        else if (step === 'pushing') maxStage = Math.max(maxStage, 5);
        else if (step === 'pr_opened' || step === 'done') maxStage = Math.max(maxStage, 6);
      }
      return maxStage;
    }
    default:
      return 1;
  }
}

function normalizeRepo(item) {
  return {
    id: item.id,
    githubId: item.github_id,
    name: item.full_name,
    defaultBranch: item.default_branch,
    cloneUrl: item.clone_url,
    isPrivate: Boolean(item.is_private),
    isActive: Boolean(item.is_active),
    syncedAt: item.synced_at,
    createdAt: item.created_at,
    language: 'Git',
    description: item.clone_url || '',
    updatedAt: formatRelativeTime(item.synced_at || item.created_at),
  };
}

function normalizeIssue(item, repo) {
  return {
    id: item.id ?? item.number,
    number: item.number ?? item.id,
    repoId: repo?.id,
    repoName: repo?.name || '',
    title: item.title || `Issue #${item.number}`,
    description: item.body || 'No description provided.',
    author: item.author || 'github',
    createdAt: formatRelativeTime(item.created_at),
    labels: Array.isArray(item.labels) ? item.labels : [],
    htmlUrl: item.html_url || '',
    isCustom: false,
  };
}

function normalizeJob(item, repoList = []) {
  const repo = repoList.find((r) => r.id === item.repository);
  const firstLine = (item.task_text || '').split('\n')[0].trim();
  const titlePrefix = item.issue_number ? `#${item.issue_number}: ` : '';
  return {
    id: item.id,
    repositoryId: item.repository,
    repoName: repo ? repo.name : `Repository #${item.repository}`,
    issueNumber: item.issue_number,
    taskText: item.task_text || '',
    issueTitle: `${titlePrefix}${firstLine || 'AutoPR Task'}`,
    status: item.status,
    runtimeProfile: item.runtime_profile || '',
    attemptCount: item.attempt_count ?? 0,
    maxAttempts: item.max_attempts ?? 3,
    attempts: `${item.attempt_count ?? 0}/${item.max_attempts ?? 3}`,
    maxCost: item.max_cost || '1.00',
    totalCost:
      item.total_cost !== undefined && item.total_cost !== null
        ? Number.parseFloat(item.total_cost) || 0
        : null,
    branchName: item.branch_name || '',
    errorMessage: item.error_message || '',
    hasDiff: Boolean(item.has_diff),
    pullRequestId: item.pull_request_id ?? null,
    createdAt: item.created_at,
    startedAt: item.started_at,
    finishedAt: item.finished_at,
    isCurrentActive: ACTIVE_JOB_STATUSES.has(item.status),
  };
}

function formatEventLogLine(ev) {
  const step = (ev.step || 'info').toUpperCase();
  const level = (ev.level || 'info').toUpperCase();
  const timeStr = ev.created_at
    ? new Date(ev.created_at).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '--:--:--';
  const rawMessage = ev.message || '';
  const message =
    ev.step === 'failed' || ev.step === 'retrying' || ev.level === 'error'
      ? formatCleanFailureMessage(rawMessage, 3)
      : rawMessage;
  return {
    id: ev.id,
    step: ev.step || '',
    level: ev.level || 'info',
    createdAt: ev.created_at,
    text: `[${timeStr}] [${step}]${level === 'ERROR' ? ' [ERROR]' : ''} ${message}`,
  };
}

export function AppProvider({ children }) {
  const [currentView, setCurrentView] = useState('landing');
  const [jobDetailTab, setJobDetailTab] = useState('console');
  const lenisRef = useRef(null);

  // Auth & User state
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAccessToken()));
  const [authLoading, setAuthLoading] = useState(true);

  // Domain state
  const [repositories, setRepositories] = useState([]);
  const [issues, setIssues] = useState([]);
  const [issuesCountByRepo, setIssuesCountByRepo] = useState({});
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [issuesError, setIssuesError] = useState('');

  const [jobs, setJobs] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [selectedPrId, setSelectedPrId] = useState(null);
  const [selectedPullRequest, setSelectedPullRequest] = useState(null);
  const [selectedPrLoading, setSelectedPrLoading] = useState(false);
  const [selectedPrComments, setSelectedPrComments] = useState([]);
  const [selectedPrCommentsLoading, setSelectedPrCommentsLoading] = useState(false);

  const [billingBalance, setBillingBalance] = useState(null);
  const [billingBalanceLoading, setBillingBalanceLoading] = useState(false);
  const [billingBalanceError, setBillingBalanceError] = useState('');
  const [usageRecords, setUsageRecords] = useState([]);
  const [usageLoading, setUsageLoading] = useState(false);
  const [healthStatus, setHealthStatus] = useState({ status: 'checking' });

  // Analytics Dashboard state
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [analyticsFilters, setAnalyticsFilters] = useState({
    from: '',
    to: '',
    period: 'daily',
    repo: '',
    trigger: 'all',
  });

  const [selectedRepo, setSelectedRepo] = useState(null);
  const [selectedIssue, setSelectedIssue] = useState(null);

  // Active job detail state
  const [activeJobId, setActiveJobId] = useState(null);
  const [activeJob, setActiveJob] = useState(null);
  const [activeJobEvents, setActiveJobEvents] = useState([]);
  const [activeJobDiff, setActiveJobDiff] = useState('');
  const [activeJobCost, setActiveJobCost] = useState({
    total_cost: '0.000000',
    input_tokens: 0,
    output_tokens: 0,
    attempts: [],
  });

  // Dedicated Diffs Explorer state
  const [selectedDiffJobId, setSelectedDiffJobId] = useState(null);
  const [jobDiffsById, setJobDiffsById] = useState({});
  const [loadingDiffJobId, setLoadingDiffJobId] = useState(null);

  // UI state
  const [isCustomTaskModalOpen, setIsCustomTaskModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [pollingActive, setPollingActive] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [togglingRepoIds, setTogglingRepoIds] = useState({});
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [isLoadingJobs, setIsLoadingJobs] = useState(false);
  const [isCreatingJob, setIsCreatingJob] = useState(false);
  const [isCancellingJob, setIsCancellingJob] = useState(false);

  const lastEventIdRef = useRef(0);
  const repositoriesRef = useRef([]);
  useEffect(() => {
    repositoriesRef.current = repositories;
  }, [repositories]);

  // Lenis Global Smooth Scrolling + Scroll Progress Indicator
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const updateProgress = (scrollPos) => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, scrollPos / maxScroll));
      document.documentElement.style.setProperty('--scroll-progress', ratio.toFixed(4));
    };

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const onNativeScroll = () => updateProgress(window.scrollY || 0);
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      onNativeScroll();
      return () => window.removeEventListener('scroll', onNativeScroll);
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      allowNestedScroll: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ({ scroll }) => {
      updateProgress(scroll);
    });

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);
    updateProgress(window.scrollY || 0);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      resizeObserver = new ResizeObserver(() => {
        lenis.resize();
        updateProgress(window.scrollY || 0);
      });
      resizeObserver.observe(document.body);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Lock background scroll and pause Lenis while the task modal is open
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (!isCustomTaskModalOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (lenisRef.current) {
      lenisRef.current.stop();
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (lenisRef.current) {
        lenisRef.current.start();
      }
    };
  }, [isCustomTaskModalOpen]);

  // Re-measure scroll height when views or async data update
  useEffect(() => {
    const timer = setTimeout(() => {
      if (lenisRef.current) {
        lenisRef.current.resize();
      }
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, (window.scrollY || 0) / maxScroll));
      document.documentElement.style.setProperty('--scroll-progress', ratio.toFixed(4));
    }, 80);
    return () => clearTimeout(timer);
  }, [
    currentView,
    jobDetailTab,
    analyticsData,
    jobs.length,
    pullRequests.length,
    repositories.length,
    selectedDiffJobId,
  ]);

  const scrollToTop = useCallback((immediate = false) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate });
    } else {
      window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' });
    }
  }, []);

  const scrollToSection = useCallback(
    (sectionId) => {
      const scrollNow = () => {
        const el = document.getElementById(sectionId);
        if (!el) return;
        if (lenisRef.current) {
          lenisRef.current.scrollTo(el, { offset: -76, duration: 1.1 });
        } else {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };

      if (currentView !== 'landing') {
        setCurrentView('landing');
        setTimeout(scrollNow, 90);
      } else {
        scrollNow();
      }
    },
    [currentView]
  );

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigateTo = useCallback(
    (viewId) => {
      if (viewId !== 'landing' && !getAccessToken()) {
        addToast('Please sign in with GitHub to access the Dashboard.', 'info');
        window.location.href = getGitHubLoginUrl();
        return;
      }
      setCurrentView(viewId);
      scrollToTop(false);
    },
    [addToast, scrollToTop]
  );

  const resetSessionState = useCallback(() => {
    setIsAuthenticated(false);
    setCurrentView('landing');
    setUser(null);
    setRepositories([]);
    setIssues([]);
    setJobs([]);
    setPullRequests([]);
    setSelectedPrId(null);
    setSelectedPullRequest(null);
    setSelectedPrComments([]);
    setBillingBalance(null);
    setBillingBalanceError('');
    setUsageRecords([]);
    setAnalyticsData(null);
    setAnalyticsError('');
    setSelectedRepo(null);
    setSelectedIssue(null);
    setActiveJobId(null);
    setActiveJob(null);
    setActiveJobEvents([]);
    setActiveJobDiff('');
    setActiveJobCost({
      total_cost: '0.000000',
      input_tokens: 0,
      output_tokens: 0,
      attempts: [],
    });
    setSelectedDiffJobId(null);
    setJobDiffsById({});
    setLoadingDiffJobId(null);
  }, []);

  useEffect(() => {
    setAuthExpiredHandler(() => {
      resetSessionState();
      addToast('Session expired. Please reconnect with GitHub.', 'warning');
      setCurrentView('landing');
    });
    return () => setAuthExpiredHandler(null);
  }, [addToast, resetSessionState]);

  const checkHealth = useCallback(async () => {
    try {
      const data = await fetchHealth();
      setHealthStatus(data || { status: 'ok' });
    } catch {
      setHealthStatus({ status: 'error' });
    }
  }, []);

  const loadAnalytics = useCallback(
    async (overrideFilters = null) => {
      if (!getAccessToken()) return null;
      const nextFilters = overrideFilters
        ? { ...analyticsFilters, ...overrideFilters }
        : analyticsFilters;
      if (overrideFilters) {
        setAnalyticsFilters(nextFilters);
      }
      setAnalyticsLoading(true);
      setAnalyticsError('');
      try {
        const data = await fetchAnalytics(nextFilters);
        setAnalyticsData(data);
        return data;
      } catch (err) {
        setAnalyticsError(err.message || 'Failed to load analytics.');
        return null;
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [analyticsFilters]
  );

  const loadRepos = useCallback(async () => {
    if (!getAccessToken()) return [];
    setIsLoadingRepos(true);
    try {
      const raw = await fetchRepos();
      const normalized = (Array.isArray(raw) ? raw : []).map(normalizeRepo);
      setRepositories(normalized);
      setSelectedRepo((prev) => {
        if (prev && normalized.some((r) => r.id === prev.id)) {
          return normalized.find((r) => r.id === prev.id);
        }
        return normalized[0] || null;
      });
      return normalized;
    } catch (err) {
      addToast(err.message || 'Failed to load repositories.', 'warning');
      return [];
    } finally {
      setIsLoadingRepos(false);
    }
  }, [addToast]);

  const loadJobs = useCallback(
    async (repoListOverride = null) => {
      if (!getAccessToken()) return [];
      setIsLoadingJobs(true);
      try {
        const raw = await fetchJobs();
        const repoList = repoListOverride || repositoriesRef.current;
        const normalized = (Array.isArray(raw) ? raw : []).map((item) =>
          normalizeJob(item, repoList)
        );
        setJobs(normalized);
        return normalized;
      } catch (err) {
        addToast(err.message || 'Failed to load jobs.', 'warning');
        return [];
      } finally {
        setIsLoadingJobs(false);
      }
    },
    [addToast]
  );

  const loadPullRequests = useCallback(async () => {
    if (!getAccessToken()) return [];
    try {
      const data = await fetchPullRequests();
      const list = Array.isArray(data) ? data : [];
      setPullRequests(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  const syncPullRequests = useCallback(async () => {
    if (!getAccessToken()) return [];
    try {
      const data = await apiSyncPullRequests();
      const list = Array.isArray(data?.pull_requests) ? data.pull_requests : [];
      setPullRequests(list);
      if (data?.updated > 0) {
        await loadJobs();
      }
      return list;
    } catch (err) {
      addToast(err.message || 'Failed to sync pull requests.', 'warning');
      return [];
    }
  }, [addToast, loadJobs]);

  const loadBillingBalance = useCallback(async () => {
    if (!getAccessToken()) return null;
    setBillingBalanceLoading(true);
    setBillingBalanceError('');
    try {
      const data = await fetchBillingBalance();
      setBillingBalance(data);
      return data;
    } catch (err) {
      setBillingBalance(null);
      if (err instanceof ApiError && err.status === 404) {
        setBillingBalanceError('No credit balance or plan assigned to this account yet.');
      } else {
        setBillingBalanceError(err.message || 'Failed to load billing balance.');
      }
      return null;
    } finally {
      setBillingBalanceLoading(false);
    }
  }, []);

  const loadBillingUsage = useCallback(async (fromDate = '', toDate = '') => {
    if (!getAccessToken()) return [];
    setUsageLoading(true);
    try {
      const data = await fetchBillingUsage(fromDate, toDate);
      const list = Array.isArray(data) ? data : [];
      setUsageRecords(list);
      return list;
    } catch {
      return [];
    } finally {
      setUsageLoading(false);
    }
  }, []);

  const loadJobDiff = useCallback(async (jobId) => {
    if (!jobId || !getAccessToken()) return '';
    setLoadingDiffJobId(jobId);
    try {
      const data = await fetchJobDiff(jobId);
      const diffText = data?.diff || '';
      setJobDiffsById((prev) => ({ ...prev, [jobId]: diffText }));
      return diffText;
    } catch {
      setJobDiffsById((prev) => ({ ...prev, [jobId]: '' }));
      return '';
    } finally {
      setLoadingDiffJobId((curr) => (curr === jobId ? null : curr));
    }
  }, []);

  const loadJobDetails = useCallback(
    async (jobId) => {
      if (!jobId || !getAccessToken()) return;
      try {
        const [jobData, eventsData, diffData, costData] = await Promise.all([
          fetchJob(jobId),
          fetchJobEvents(jobId),
          fetchJobDiff(jobId).catch(() => ({ diff: '' })),
          fetchJobCost(jobId).catch(() => ({
            total_cost: '0.000000',
            input_tokens: 0,
            output_tokens: 0,
            attempts: [],
          })),
        ]);
        const normalized = normalizeJob(jobData, repositoriesRef.current);
        setActiveJob(normalized);
        setActiveJobId(normalized.id);
        setJobs((prev) =>
          prev.some((j) => j.id === normalized.id)
            ? prev.map((j) => (j.id === normalized.id ? normalized : j))
            : [normalized, ...prev]
        );

        const formattedEvents = (Array.isArray(eventsData) ? eventsData : []).map(
          formatEventLogLine
        );
        setActiveJobEvents(formattedEvents);
        lastEventIdRef.current =
          formattedEvents.length > 0
            ? formattedEvents[formattedEvents.length - 1].id
            : 0;
        const diffText = diffData?.diff || '';
        setActiveJobDiff(diffText);
        setJobDiffsById((prev) => ({ ...prev, [normalized.id]: diffText }));
        setActiveJobCost(
          costData || {
            total_cost: '0.000000',
            input_tokens: 0,
            output_tokens: 0,
            attempts: [],
          }
        );
      } catch (err) {
        addToast(err.message || `Failed to load job #${jobId}.`, 'warning');
      }
    },
    [addToast]
  );

  const loadAuthenticatedWorkspace = useCallback(async () => {
    if (!getAccessToken()) {
      setAuthLoading(false);
      return;
    }
    try {
      const meData = await fetchMe();
      setUser(meData);
      setIsAuthenticated(true);
      if (meData?.username) {
        saveAuthSession({ username: meData.username });
      }
      const [repoList] = await Promise.all([
        loadRepos(),
        loadPullRequests(),
        loadBillingBalance(),
        loadBillingUsage(),
        loadAnalytics(),
      ]);
      const jobList = await loadJobs(repoList);
      if (jobList.length > 0) {
        const running = jobList.find((j) => ACTIVE_JOB_STATUSES.has(j.status));
        const target = running || jobList[0];
        const diffTarget = jobList.find((j) => j.hasDiff) || target;
        setSelectedDiffJobId(diffTarget.id);
        await loadJobDetails(target.id);
        if (diffTarget.id !== target.id) {
          await loadJobDiff(diffTarget.id);
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearAuthSession();
        resetSessionState();
      } else {
        addToast(err.message || 'Failed to load account data.', 'warning');
      }
    } finally {
      setAuthLoading(false);
    }
  }, [
    addToast,
    loadAnalytics,
    loadBillingBalance,
    loadBillingUsage,
    loadJobDetails,
    loadJobDiff,
    loadJobs,
    loadPullRequests,
    loadRepos,
    resetSessionState,
  ]);

  // Handle OAuth hash callback and initial boot
  useEffect(() => {
    checkHealth();
    const rawHash = window.location.hash || '';
    if (rawHash.startsWith('#') && rawHash.length > 1) {
      const params = new URLSearchParams(rawHash.slice(1));
      const access = params.get('access');
      const refresh = params.get('refresh');
      const username = params.get('username');
      const authError = params.get('auth_error');

      if (access && refresh) {
        saveAuthSession({ access, refresh, username });
        setIsAuthenticated(true);
        window.history.replaceState(null, '', window.location.pathname);
        addToast(`GitHub OAuth authorized for @${username || 'user'}`, 'success');
        setCurrentView('dashboard');
        loadAuthenticatedWorkspace();
        return;
      }

      if (authError) {
        window.history.replaceState(null, '', window.location.pathname);
        addToast(authError, 'warning');
      }
    }

    loadAuthenticatedWorkspace();
  }, [addToast, checkHealth, loadAuthenticatedWorkspace]);

  const loginWithGitHub = useCallback(() => {
    window.location.href = getGitHubLoginUrl();
  }, []);

  const disconnectGitHubAccount = useCallback(async () => {
    try {
      await apiDisconnectGitHub();
      clearAuthSession();
      resetSessionState();
      addToast('GitHub account disconnected.', 'warning');
      navigateTo('landing');
    } catch (err) {
      addToast(err.message || 'Could not disconnect GitHub account.', 'warning');
    }
  }, [addToast, navigateTo, resetSessionState]);

  const loadRepoIssues = useCallback(
    async (repo) => {
      if (!repo?.id) return;
      setIssuesLoading(true);
      setIssuesError('');
      try {
        const data = await fetchRepoIssues(repo.id);
        const normalized = (Array.isArray(data) ? data : []).map((item) =>
          normalizeIssue(item, repo)
        );
        setIssues(normalized);
        setIssuesCountByRepo((prev) => ({ ...prev, [repo.id]: normalized.length }));
      } catch (err) {
        setIssues([]);
        setIssuesError(err.message || 'Could not fetch repository issues.');
        addToast(err.message || 'Could not fetch repository issues.', 'warning');
      } finally {
        setIssuesLoading(false);
      }
    },
    [addToast]
  );

  const selectRepoAndLoadIssues = useCallback(
    (repo) => {
      setSelectedRepo(repo);
      navigateTo('repo-issues');
      loadRepoIssues(repo);
    },
    [loadRepoIssues, navigateTo]
  );

  const triggerSyncRepos = useCallback(async () => {
    if (!getAccessToken()) {
      loginWithGitHub();
      return;
    }
    setIsSyncing(true);
    try {
      const result = await apiSyncRepos();
      const updated = await loadRepos();
      loadAnalytics();
      const count = result?.synced ?? updated.length;
      addToast(`Successfully synchronized ${count} repositories from GitHub.`, 'success');
    } catch (err) {
      addToast(err.message || 'Repository sync failed.', 'warning');
    } finally {
      setIsSyncing(false);
    }
  }, [addToast, loadAnalytics, loadRepos, loginWithGitHub]);

  const toggleRepoStatus = useCallback(
    async (repo, nextActive) => {
      if (!repo?.id) return null;
      if (!getAccessToken()) {
        loginWithGitHub();
        return null;
      }

      const prevActive = Boolean(repo.isActive);
      const targetState = typeof nextActive === 'boolean' ? nextActive : !prevActive;

      setTogglingRepoIds((prev) => ({ ...prev, [repo.id]: true }));
      setRepositories((prev) =>
        prev.map((item) =>
          item.id === repo.id ? { ...item, isActive: targetState } : item
        )
      );
      setSelectedRepo((prev) =>
        prev?.id === repo.id ? { ...prev, isActive: targetState } : prev
      );

      try {
        const updatedRaw = await apiToggleRepoActive(repo.id, targetState);
        const updated = normalizeRepo(updatedRaw);
        setRepositories((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setSelectedRepo((prev) =>
          prev?.id === updated.id ? updated : prev
        );
        addToast(
          updated.isActive
            ? `${updated.name} switched ON for autonomous jobs.`
            : `${updated.name} switched OFF.`,
          updated.isActive ? 'success' : 'info'
        );
        return updated;
      } catch (err) {
        setRepositories((prev) =>
          prev.map((item) =>
            item.id === repo.id ? { ...item, isActive: prevActive } : item
          )
        );
        setSelectedRepo((prev) =>
          prev?.id === repo.id ? { ...prev, isActive: prevActive } : prev
        );
        addToast(err.message || 'Could not update repository switch.', 'warning');
        return null;
      } finally {
        setTogglingRepoIds((prev) => {
          const next = { ...prev };
          delete next[repo.id];
          return next;
        });
      }
    },
    [addToast, loginWithGitHub]
  );

  const dispatchNewJob = useCallback(
    async ({ repositoryId, taskText, issueNumber = null }) => {
      if (!getAccessToken()) {
        loginWithGitHub();
        return null;
      }
      setIsCreatingJob(true);
      try {
        const payload = {
          repository: repositoryId,
          task_text: taskText,
        };
        if (issueNumber !== null && issueNumber !== undefined) {
          payload.issue_number = issueNumber;
        }
        const created = await apiCreateJob(payload);
        const normalized = normalizeJob(created, repositoriesRef.current);
        setJobs((prev) => [normalized, ...prev]);
        setActiveJob(normalized);
        setActiveJobId(normalized.id);
        setSelectedDiffJobId(normalized.id);
        setActiveJobEvents([]);
        setActiveJobDiff('');
        setActiveJobCost({
          total_cost: '0.000000',
          input_tokens: 0,
          output_tokens: 0,
          attempts: [],
        });
        lastEventIdRef.current = 0;
        setPollingActive(true);
        setJobDetailTab('console');
        addToast(
          `AutoPR Job #${normalized.id} queued for ${normalized.repoName}!`,
          'success'
        );
        navigateTo('job-detail');
        await loadJobDetails(normalized.id);
        loadAnalytics();
        return normalized;
      } catch (err) {
        addToast(err.message || 'Failed to create AutoPR job.', 'warning');
        return null;
      } finally {
        setIsCreatingJob(false);
      }
    },
    [addToast, loadAnalytics, loadJobDetails, loginWithGitHub, navigateTo]
  );

  const handleCancelJob = useCallback(
    async (jobId) => {
      if (!jobId) return;
      setIsCancellingJob(true);
      try {
        const updated = await apiCancelJob(jobId);
        const normalized = normalizeJob(updated, repositoriesRef.current);
        setJobs((prev) =>
          prev.map((j) => (j.id === normalized.id ? normalized : j))
        );
        if (activeJobId === normalized.id) {
          setActiveJob(normalized);
        }
        loadAnalytics();
        addToast(`Job #${normalized.id} cancelled.`, 'warning');
      } catch (err) {
        addToast(err.message || `Could not cancel job #${jobId}.`, 'warning');
      } finally {
        setIsCancellingJob(false);
      }
    },
    [activeJobId, addToast, loadAnalytics]
  );

  const openJobDetail = useCallback(
    async (jobId, initialTab = 'console') => {
      setActiveJobId(jobId);
      setJobDetailTab(initialTab);
      setPollingActive(true);
      navigateTo('job-detail');
      await loadJobDetails(jobId);
    },
    [loadJobDetails, navigateTo]
  );

  const openDiffsExplorer = useCallback(
    async (jobId = null) => {
      const targetId =
        jobId ||
        selectedDiffJobId ||
        jobs.find((j) => j.hasDiff)?.id ||
        activeJobId ||
        jobs[0]?.id ||
        null;
      if (targetId) {
        setSelectedDiffJobId(targetId);
      }
      navigateTo('diffs');
      if (targetId) {
        await loadJobDiff(targetId);
      }
    },
    [activeJobId, jobs, loadJobDiff, navigateTo, selectedDiffJobId]
  );

  const openNewJobView = useCallback(() => {
    setSelectedIssue(null);
    navigateTo('new-job');
  }, [navigateTo]);

  const refreshJobDetail = useCallback(async () => {
    if (!activeJobId) return;
    await loadPullRequests();
    await loadJobDetails(activeJobId);
  }, [activeJobId, loadJobDetails, loadPullRequests]);

  const loadSelectedPrComments = useCallback(
    async (prId) => {
      if (!prId || !getAccessToken()) {
        setSelectedPrComments([]);
        return [];
      }
      setSelectedPrCommentsLoading(true);
      try {
        const comments = await fetchPRComments(prId);
        const list = Array.isArray(comments) ? comments : [];
        setSelectedPrComments(list);
        return list;
      } catch (err) {
        setSelectedPrComments([]);
        addToast(err.message || `Failed to load comments for PR #${prId}.`, 'warning');
        return [];
      } finally {
        setSelectedPrCommentsLoading(false);
      }
    },
    [addToast]
  );

  const openPullRequestDetail = useCallback(
    async (prId) => {
      if (!prId || !getAccessToken()) return;
      setSelectedPrId(prId);
      setSelectedPullRequest(null);
      setSelectedPrComments([]);
      setSelectedPrLoading(true);
      setSelectedPrCommentsLoading(true);
      navigateTo('pr-detail');
      try {
        const [prData, commentsData] = await Promise.all([
          fetchPullRequest(prId),
          fetchPRComments(prId).catch(() => []),
        ]);
        setSelectedPullRequest(prData);
        setSelectedPrComments(Array.isArray(commentsData) ? commentsData : []);
        if (prData?.id) {
          setPullRequests((prev) =>
            prev.map((item) => (item.id === prData.id ? prData : item))
          );
        }
        if (prData?.job) {
          loadJobDiff(prData.job);
        }
      } catch (err) {
        addToast(err.message || `Failed to load pull request #${prId}.`, 'warning');
      } finally {
        setSelectedPrLoading(false);
        setSelectedPrCommentsLoading(false);
      }
    },
    [addToast, loadJobDiff, navigateTo]
  );

  // Poll active job stream while viewing JobDetailView
  useEffect(() => {
    if (
      currentView !== 'job-detail' ||
      !pollingActive ||
      !activeJobId ||
      !activeJob ||
      !ACTIVE_JOB_STATUSES.has(activeJob.status)
    ) {
      return undefined;
    }

    const intervalId = setInterval(async () => {
      try {
        const streamData = await streamJob(activeJobId, lastEventIdRef.current);
        const newEvents = Array.isArray(streamData?.events)
          ? streamData.events.map(formatEventLogLine)
          : [];

        if (newEvents.length > 0) {
          setActiveJobEvents((prev) => {
            const seen = new Set(prev.map((e) => e.id));
            const unique = newEvents.filter((e) => !seen.has(e.id));
            return [...prev, ...unique];
          });
          lastEventIdRef.current = newEvents[newEvents.length - 1].id;
        }

        const nextStatus = streamData?.status;
        if (nextStatus && nextStatus !== activeJob.status) {
          await loadJobDetails(activeJobId);
          if (TERMINAL_JOB_STATUSES.has(nextStatus)) {
            await Promise.all([loadPullRequests(), loadBillingUsage(), loadAnalytics()]);
            if (nextStatus === 'pr_opened' || nextStatus === 'done') {
              addToast(`Job #${activeJobId} completed (${nextStatus})!`, 'success');
            } else if (nextStatus === 'failed') {
              addToast(`Job #${activeJobId} failed.`, 'warning');
            }
          }
        }
      } catch {
        // Ignore transient poll errors; 401 refresh is handled inside apiFetch
      }
    }, 2500);

    return () => clearInterval(intervalId);
  }, [
    activeJob,
    activeJobId,
    addToast,
    currentView,
    loadAnalytics,
    loadBillingUsage,
    loadJobDetails,
    loadPullRequests,
    pollingActive,
  ]);

  const pipelineStage = activeJob
    ? getStageFromStatus(activeJob.status, activeJobEvents)
    : 1;

  const displayUsername =
    user?.github_login || user?.username || getStoredUsername() || '';

  const value = {
    currentView,
    navigateTo,
    scrollToSection,
    scrollToTop,
    openNewJobView,
    jobDetailTab,
    setJobDetailTab,
    user,
    displayUsername,
    isAuthenticated,
    authLoading,
    loginWithGitHub,
    disconnectGitHubAccount,
    repositories,
    isLoadingRepos,
    loadRepos,
    issues,
    issuesCountByRepo,
    issuesLoading,
    issuesError,
    loadRepoIssues,
    selectRepoAndLoadIssues,
    jobs,
    isLoadingJobs,
    loadJobs,
    pullRequests,
    loadPullRequests,
    syncPullRequests,
    selectedPrId,
    selectedPullRequest,
    selectedPrLoading,
    selectedPrComments,
    selectedPrCommentsLoading,
    openPullRequestDetail,
    loadSelectedPrComments,
    billingBalance,
    billingBalanceLoading,
    billingBalanceError,
    loadBillingBalance,
    usageRecords,
    usageLoading,
    loadBillingUsage,
    analyticsData,
    analyticsLoading,
    analyticsError,
    analyticsFilters,
    setAnalyticsFilters,
    loadAnalytics,
    healthStatus,
    checkHealth,
    selectedRepo,
    setSelectedRepo,
    selectedIssue,
    setSelectedIssue,
    activeJobId,
    activeJob,
    activeJobEvents,
    activeJobDiff,
    activeJobCost,
    pipelineStage,
    openJobDetail,
    refreshJobDetail,
    handleCancelJob,
    isCancellingJob,
    selectedDiffJobId,
    setSelectedDiffJobId,
    jobDiffsById,
    loadingDiffJobId,
    loadJobDiff,
    openDiffsExplorer,
    isCustomTaskModalOpen,
    setIsCustomTaskModalOpen,
    toasts,
    addToast,
    removeToast,
    pollingActive,
    setPollingActive,
    autoScroll,
    setAutoScroll,
    isSyncing,
    triggerSyncRepos,
    togglingRepoIds,
    toggleRepoStatus,
    dispatchNewJob,
    isCreatingJob,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
