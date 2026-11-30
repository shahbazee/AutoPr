import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  ApiError,
  cancelJob as apiCancelJob,
  clearAuthSession,
  createJob as apiCreateJob,
  disconnectGitHub as apiDisconnectGitHub,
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
  syncRepos as apiSyncRepos,
} from '../api/client';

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
      return 1;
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
    attemptCount: item.attempt_count ?? 0,
    maxAttempts: item.max_attempts ?? 3,
    attempts: `${item.attempt_count ?? 0}/${item.max_attempts ?? 3}`,
    maxCost: item.max_cost || '1.00',
    branchName: item.branch_name || '',
    errorMessage: item.error_message || '',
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
  return {
    id: ev.id,
    step: ev.step || '',
    level: ev.level || 'info',
    createdAt: ev.created_at,
    text: `[${timeStr}] [${step}]${level === 'ERROR' ? ' [ERROR]' : ''} ${ev.message}`,
  };
}

export function AppProvider({ children }) {
  const [currentView, setCurrentView] = useState('landing');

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

  // UI state
  const [isCustomTaskModalOpen, setIsCustomTaskModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [pollingActive, setPollingActive] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [isLoadingJobs, setIsLoadingJobs] = useState(false);
  const [isCreatingJob, setIsCreatingJob] = useState(false);
  const [isCancellingJob, setIsCancellingJob] = useState(false);

  const lastEventIdRef = useRef(0);
  const repositoriesRef = useRef([]);
  useEffect(() => {
    repositoriesRef.current = repositories;
  }, [repositories]);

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

  const navigateTo = useCallback((viewId) => {
    setCurrentView(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const resetSessionState = useCallback(() => {
    setIsAuthenticated(false);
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
        setActiveJobDiff(diffData?.diff || '');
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
      ]);
      const jobList = await loadJobs(repoList);
      if (jobList.length > 0) {
        const running = jobList.find((j) => ACTIVE_JOB_STATUSES.has(j.status));
        const target = running || jobList[0];
        await loadJobDetails(target.id);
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
    loadBillingBalance,
    loadBillingUsage,
    loadJobDetails,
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
        addToast(
          `GitHub OAuth authorized for @${username || 'user'}`,
          'success'
        );
        setCurrentView('repos');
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
      const count = result?.synced ?? updated.length;
      addToast(`Successfully synchronized ${count} repositories from GitHub.`, 'success');
    } catch (err) {
      addToast(err.message || 'Repository sync failed.', 'warning');
    } finally {
      setIsSyncing(false);
    }
  }, [addToast, loadRepos, loginWithGitHub]);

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
        addToast(
          `AutoPR Job #${normalized.id} queued for ${normalized.repoName}!`,
          'success'
        );
        navigateTo('job-detail');
        await loadJobDetails(normalized.id);
        return normalized;
      } catch (err) {
        addToast(err.message || 'Failed to create AutoPR job.', 'warning');
        return null;
      } finally {
        setIsCreatingJob(false);
      }
    },
    [addToast, loadJobDetails, loginWithGitHub, navigateTo]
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
        addToast(`Job #${normalized.id} cancelled.`, 'warning');
      } catch (err) {
        addToast(err.message || `Could not cancel job #${jobId}.`, 'warning');
      } finally {
        setIsCancellingJob(false);
      }
    },
    [activeJobId, addToast]
  );

  const openJobDetail = useCallback(
    async (jobId) => {
      setActiveJobId(jobId);
      setPollingActive(true);
      navigateTo('job-detail');
      await loadJobDetails(jobId);
    },
    [loadJobDetails, navigateTo]
  );

  const openNewJobView = useCallback(() => {
    setSelectedIssue(null);
    navigateTo('new-job');
  }, [navigateTo]);

  const refreshJobDetail = useCallback(async () => {
    if (!activeJobId) return;
    await loadJobDetails(activeJobId);
    await loadPullRequests();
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
      } catch (err) {
        addToast(err.message || `Failed to load pull request #${prId}.`, 'warning');
      } finally {
        setSelectedPrLoading(false);
        setSelectedPrCommentsLoading(false);
      }
    },
    [addToast, navigateTo]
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
            await loadPullRequests();
            await loadBillingUsage();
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
    openNewJobView,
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
