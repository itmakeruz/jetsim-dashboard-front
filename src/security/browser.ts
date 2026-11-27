import axios, { type AxiosInstance } from 'axios';
const baseURL = import.meta.env.VITE_API_BASE_URL;
const prefix = '';
const sessionScope = String(baseURL) + prefix;
const bare = axios.create({ baseURL, withCredentials: true, timeout: 15000 });
let token: string | null = null;
let refreshTask: Promise<string | null> | null = null;
let loggingOut = false;
let revision = 0;
let identityRevision = 0;
export const getSessionIdentity = () => identityRevision;
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('jetsim-session:' + sessionScope) : null;
const publish = () => window.dispatchEvent(new CustomEvent('session-token', { detail: token }));
function clearSession() { token = null; loggingOut = true; revision++; identityRevision++; publish(); }
channel?.addEventListener('message', event => {
  if (event.data?.type === 'logout' || event.data?.type === 'login') {
    // A different account must never inherit the previous account's cached profile.
    clearSession();
    if (event.data.type === 'login') window.location.reload();
  }
});
for (const key of ['token', 'partner_token', 'access_token', 'jetsim_token', 'auth-storage']) {
  try { localStorage.removeItem(key); } catch { /* Storage can be disabled by the browser. */ }
}
export const tokenMemory = {
  getItem: (_key?: string) => token,
  setItem: (_key: string, value: string) => {
    clearSession();
    token = value; loggingOut = false; revision++;
    publish(); channel?.postMessage({ type: 'login' });
  },
  removeItem: (_key?: string) => {
    clearSession(); channel?.postMessage({ type: 'logout' });
    void bare.post(prefix + '/auth/logout').catch(() => {});
  },
};
export async function restoreSession(throwOnUnavailable = false): Promise<string | null> {
  if (loggingOut) return null;
  if (!refreshTask) {
    const startedRevision = revision;
    const refresh = async () => {
      if (startedRevision !== revision || loggingOut) return token;
      try {
        const response = await bare.post(prefix + '/auth/refresh');
        if (startedRevision !== revision || loggingOut) return token;
        token = response.data.access_token || response.data.data?.access_token || null;
        revision++; publish();
        return token;
      } catch (error) {
        if (startedRevision !== revision || loggingOut) return token;
        if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status || 0)) {
          clearSession(); return null;
        }
        // A network outage must not revoke a valid session or erase its refresh cookie.
        throw error;
      }
    };
    refreshTask = (async () => {
      if (navigator.locks) return navigator.locks.request('jetsim-refresh:' + sessionScope, refresh);
      return refresh();
    })().finally(() => { refreshTask = null; });
  }
  try { return await refreshTask; }
  catch (error) { if (throwOnUnavailable) throw error; return null; }
}
const publicAuth = (url: string) => /\/auth\/(login|send-otp|confirm-email|forgot-password|reset-password|refresh|logout)(?:[/?]|$)/.test(url);
export function secureHttp(client: AxiosInstance) {
  client.defaults.withCredentials = true;
  client.interceptors.request.use(async config => {
    if (!publicAuth(config.url || '')) {
      if (!token) await restoreSession(true);
      if (token) config.headers.Authorization = `Bearer ${token}`;
      (config as any)._sessionIdentity = identityRevision;
    }
    return config;
  });
  const staleAccount = (config: any) => config?._sessionIdentity !== undefined && config._sessionIdentity !== identityRevision;
  client.interceptors.response.use(response => {
    if (staleAccount(response.config)) throw new axios.CanceledError('Account changed');
    return response;
  }, async error => {
    const config = error.config;
    if (staleAccount(config)) throw new axios.CanceledError('Account changed');
    if (error.response?.status === 401 && config && !config._sessionRetry && !publicAuth(config.url || '')) {
      config._sessionRetry = true;
      // Another request may already have refreshed the failed token.
      if (token && config.headers.Authorization !== `Bearer ${token}`) return client(config);
      if (await restoreSession(true)) return client(config);
    }
    return Promise.reject(error);
  });
}
