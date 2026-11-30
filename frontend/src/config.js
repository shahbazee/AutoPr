const defaultBaseUrl =
  typeof window !== 'undefined' &&
  window.location.protocol.startsWith('http') &&
  window.location.port !== '5173'
    ? `${window.location.origin}/api/`
    : 'http://localhost:8000/api/';

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL || defaultBaseUrl).replace(/\/+$/, '') + '/';

export function apiUrl(path) {
  return new URL(path.replace(/^\/+/, ''), API_BASE_URL).toString();
}
