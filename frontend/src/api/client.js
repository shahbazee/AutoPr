import { apiUrl } from '../config';

const ACCESS_TOKEN_KEY = 'autopr_access_token';
const REFRESH_TOKEN_KEY = 'autopr_refresh_token';
const USERNAME_KEY = 'autopr_username';

let refreshPromise = null;
let authExpiredHandler = null;

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function setAuthExpiredHandler(handler) {
  authExpiredHandler = handler;
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUsername() {
  return localStorage.getItem(USERNAME_KEY);
}

export function saveAuthSession({ access, refresh, username }) {
  if (access) localStorage.setItem(ACCESS_TOKEN_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
  if (username) localStorage.setItem(USERNAME_KEY, username);
}

export function clearAuthSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USERNAME_KEY);
}

export async function refreshAccessToken() {
  const refresh = getRefreshToken();
  if (!refresh) {
    return null;
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(apiUrl('auth/refresh/'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ refresh }),
        });

        if (!response.ok) {
          clearAuthSession();
          if (authExpiredHandler) authExpiredHandler();
          return null;
        }

        const data = await response.json();
        if (!data?.access) {
          clearAuthSession();
          if (authExpiredHandler) authExpiredHandler();
          return null;
        }

        saveAuthSession({
          access: data.access,
          refresh: data.refresh,
        });
        return data.access;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

async function parseResponseBody(response) {
  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

export async function apiFetch(path, options = {}) {
  const { auth = true, headers: customHeaders = {}, _retried = false, ...rest } = options;
  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (rest.body && !(rest.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(apiUrl(path), {
    ...rest,
    headers,
  });

  if (response.status === 401 && auth && !_retried) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      return apiFetch(path, {
        ...options,
        _retried: true,
      });
    }
  }

  const data = await parseResponseBody(response);
  if (!response.ok) {
    const message =
      data?.detail ||
      data?.deatil ||
      data?.error ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export function getGitHubLoginUrl() {
  return apiUrl('auth/github/login/');
}

export function fetchMe() {
  return apiFetch('me/');
}

export function disconnectGitHub() {
  return apiFetch('auth/github/disconnect/', { method: 'DELETE' });
}

export function fetchRepos() {
  return apiFetch('repos/');
}

export function syncRepos() {
  return apiFetch('repos/sync/', { method: 'POST' });
}

export function toggleRepoActive(repoId, isActive) {
  return apiFetch(`repos/${repoId}/`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: Boolean(isActive) }),
  });
}

export function fetchRepoIssues(repoId) {
  return apiFetch(`repos/${repoId}/issues/`);
}

export function fetchJobs() {
  return apiFetch('jobs/');
}

export function createJob(payload) {
  return apiFetch('jobs/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchJob(jobId) {
  return apiFetch(`jobs/${jobId}/`);
}

export function fetchJobEvents(jobId) {
  return apiFetch(`jobs/${jobId}/events/`);
}

export function streamJob(jobId, afterId = null) {
  const query = afterId ? `?after=${encodeURIComponent(afterId)}` : '';
  return apiFetch(`jobs/${jobId}/stream/${query}`);
}

export function fetchJobDiff(jobId) {
  return apiFetch(`jobs/${jobId}/diff/`);
}

export function fetchJobCost(jobId) {
  return apiFetch(`jobs/${jobId}/cost/`);
}

export function cancelJob(jobId) {
  return apiFetch(`jobs/${jobId}/cancel/`, { method: 'POST' });
}

export function fetchPullRequests() {
  return apiFetch('pull-requests/');
}

export function syncPullRequests() {
  return apiFetch('pull-requests/sync/', { method: 'POST' });
}

export function fetchPullRequest(prId) {
  return apiFetch(`pull-requests/${prId}/`);
}

export function fetchPRComments(prId) {
  return apiFetch(`pull-requests/${prId}/comments/`);
}

export function fetchBillingBalance() {
  return apiFetch('billing/balance/');
}

export function fetchBillingUsage(fromDate = '', toDate = '') {
  const params = new URLSearchParams();
  if (fromDate) params.set('from', fromDate);
  if (toDate) params.set('to', toDate);
  const qs = params.toString();
  return apiFetch(`billing/usage/${qs ? `?${qs}` : ''}`);
}

export function fetchAnalytics(filters = {}) {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.period) params.set('period', filters.period);
  if (filters.repo) params.set('repo', String(filters.repo));
  if (filters.trigger && filters.trigger !== 'all') {
    params.set('trigger', filters.trigger);
  }
  const qs = params.toString();
  return apiFetch(`analytics/${qs ? `?${qs}` : ''}`);
}

export function fetchHealth() {
  return apiFetch('health/', { auth: false });
}

export function askAssistant(question, history = []) {
  return apiFetch('assistant/ask/', {
    method: 'POST',
    body: JSON.stringify({ question, history }),
  });
}
