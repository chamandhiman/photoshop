/**
 * Centralized API Request Layer & Cloud Connection State Manager.
 * - Distinguishes sleeping/unavailable backend (502/503/504/network/timeout)
 *   from configuration errors (API_ORIGIN_NOT_CONFIGURED), 401 unauthorized,
 *   and 4xx validation errors.
 * - Automatically retries safe GET requests with exponential backoff (~90s window).
 * - Never auto-retries non-idempotent POST/PUT/PATCH/DELETE mutations.
 */

const RETRY_DELAYS_MS = [2000, 4000, 8000, 15000, 25000, 35000]; // Total ~89s (< 90s)
const MAX_RETRY_WINDOW_MS = 90_000;
const DEFAULT_TIMEOUT_MS = 15_000;

export class ApiClientError extends Error {
  constructor(
    message,
    {
      status = 0,
      code = 'API_ERROR',
      isBackendUnavailable = false,
      isConfigError = false,
      isUnauthorized = false,
      isTimeout = false,
    } = {}
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.isBackendUnavailable = isBackendUnavailable;
    this.isConfigError = isConfigError;
    this.isUnauthorized = isUnauthorized;
    this.isTimeout = isTimeout;
  }
}

let connectionState = {
  status: 'unknown', // 'unknown' | 'connected' | 'connecting' | 'disconnected' | 'config_error'
  message: '',
  attempt: 0,
  lastUpdatedAt: 0,
};

const listeners = new Set();
let activeProbePromise = null;

function notifyConnectionState(patch) {
  connectionState = {
    ...connectionState,
    ...patch,
    lastUpdatedAt: Date.now(),
  };
  listeners.forEach((fn) => {
    try {
      fn(connectionState);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getCloudConnectionState() {
  return connectionState;
}

export function subscribeCloudConnection(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetCloudConnectionStateForTest() {
  activeProbePromise = null;
  notifyConnectionState({ status: 'unknown', message: '', attempt: 0 });
}

function classifyFailure({ status = 0, data = null, err = null }) {
  const code = data?.code || '';
  if (code === 'API_ORIGIN_NOT_CONFIGURED' || code === 'INVALID_API_ORIGIN') {
    return new ApiClientError(
      data?.error || 'Cloud configuration required: backend API_ORIGIN is not configured.',
      { status, code, isConfigError: true }
    );
  }
  if (status === 401) {
    return new ApiClientError(data?.error || 'Authentication expired or unauthorized.', {
      status,
      code: code || 'UNAUTHORIZED',
      isUnauthorized: true,
    });
  }
  if (status === 502 || status === 504 || status === 503) {
    // Firestore/Auth config 503s are distinct from sleeping/unreachable backend
    const isHardConfig =
      code === 'AUTH_NOT_CONFIGURED' ||
      code === 'FIRESTORE_NOT_INITIALIZED' ||
      code === 'R2_NOT_CONFIGURED';
    if (isHardConfig) {
      return new ApiClientError(data?.error || `Service unavailable (${status}).`, {
        status,
        code,
        isConfigError: code === 'R2_NOT_CONFIGURED',
      });
    }
    return new ApiClientError(
      data?.error || 'Cloud backend is waking up or temporarily unavailable.',
      {
        status,
        code: code || `HTTP_${status}`,
        isBackendUnavailable: true,
      }
    );
  }
  if (err?.name === 'AbortError') {
    return new ApiClientError('Request timed out while waiting for cloud backend.', {
      status: 0,
      code: 'REQUEST_TIMEOUT',
      isBackendUnavailable: true,
      isTimeout: true,
    });
  }
  if (err && (err.name === 'TypeError' || /fetch|network|ECONNREFUSED/i.test(err.message || ''))) {
    return new ApiClientError('Network error: unable to reach cloud backend.', {
      status: 0,
      code: 'NETWORK_ERROR',
      isBackendUnavailable: true,
    });
  }
  if (status >= 400) {
    return new ApiClientError(data?.error || `Request failed (${status})`, {
      status,
      code: code || `HTTP_${status}`,
    });
  }
  return new ApiClientError(err?.message || 'Unexpected API error.', { status, code });
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function singleFetch(url, { method, headers, body, timeoutMs, signal }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Executes an API request with timeout, error classification, and safe GET backoff retry.
 * Non-GET mutations are NEVER automatically retried unless idempotentRetry: true is passed.
 */
export async function apiRequest(
  url,
  {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    retryOnUnavailable,
    onRetry,
    parseJson = true,
  } = {}
) {
  const upperMethod = String(method || 'GET').toUpperCase();
  const canAutoRetry =
    typeof retryOnUnavailable === 'boolean' ? retryOnUnavailable : upperMethod === 'GET';

  const startedAt = Date.now();
  let attempt = 0;

  while (true) {
    try {
      const res = await singleFetch(url, {
        method: upperMethod,
        headers,
        body,
        timeoutMs,
        signal,
      });

      if (res.ok) {
        if (connectionState.status !== 'connected') {
          notifyConnectionState({ status: 'connected', message: 'Cloud connected', attempt: 0 });
        }
        if (!parseJson) return res;
        return await res.json().catch(() => ({}));
      }

      const data = await res.json().catch(() => null);
      const classified = classifyFailure({ status: res.status, data });

      if (classified.isConfigError) {
        notifyConnectionState({
          status: 'config_error',
          message: 'Cloud configuration required',
          attempt: 0,
        });
        throw classified;
      }

      if (!classified.isBackendUnavailable) {
        // Backend responded (401/400/403/404/409/etc.) -> backend is reachable
        if (connectionState.status !== 'connected') {
          notifyConnectionState({ status: 'connected', message: 'Cloud connected', attempt: 0 });
        }
        throw classified;
      }

      // Transient backend unavailable (502/503/504)
      const elapsed = Date.now() - startedAt;
      if (!canAutoRetry || attempt >= RETRY_DELAYS_MS.length || elapsed >= MAX_RETRY_WINDOW_MS) {
        notifyConnectionState({
          status: 'disconnected',
          message: 'Cloud unavailable',
          attempt,
        });
        throw classified;
      }

      const delayMs = RETRY_DELAYS_MS[attempt];
      attempt += 1;
      notifyConnectionState({
        status: 'connecting',
        message: 'Reconnecting to cloud services...',
        attempt,
      });
      onRetry?.({ attempt, delayMs, elapsedMs: elapsed, error: classified });
      await sleep(delayMs, signal);
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      if (err?.name === 'AbortError' && signal?.aborted) {
        throw err;
      }
      const classified = classifyFailure({ err });
      const elapsed = Date.now() - startedAt;
      if (!canAutoRetry || attempt >= RETRY_DELAYS_MS.length || elapsed >= MAX_RETRY_WINDOW_MS) {
        notifyConnectionState({
          status: 'disconnected',
          message: 'Cloud unavailable',
          attempt,
        });
        throw classified;
      }
      const delayMs = RETRY_DELAYS_MS[attempt];
      attempt += 1;
      notifyConnectionState({
        status: 'connecting',
        message: 'Reconnecting to cloud services...',
        attempt,
      });
      onRetry?.({ attempt, delayMs, elapsedMs: elapsed, error: classified });
      await sleep(delayMs, signal);
    }
  }
}

/**
 * Deduplicated health probe for manual retry without spawning parallel wake-up loops.
 */
export async function probeBackendHealth() {
  if (activeProbePromise) return activeProbePromise;
  notifyConnectionState({ status: 'connecting', message: 'Reconnecting...', attempt: 1 });
  activeProbePromise = apiRequest('/api/health', {
    method: 'GET',
    timeoutMs: 12_000,
    retryOnUnavailable: true,
  }).finally(() => {
    activeProbePromise = null;
  });
  return activeProbePromise;
}
