import { AppError, providerError, providerRateLimited, providerTimeout } from './errors.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch JSON from an upstream provider with a hard timeout and one retry on
 * transient failures (network error, 5xx, 429). Provider error payloads are
 * translated into AppErrors so callers never see raw upstream details.
 *
 * @param {string} url
 * @param {{ timeoutMs?: number, retries?: number, label?: string, headers?: Record<string,string>, fetchImpl?: typeof fetch }} [options]
 */
export async function fetchJson(url, { timeoutMs = 8000, retries = 1, label = 'provider', headers = {}, fetchImpl = fetch } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(150 * attempt);

    try {
      const res = await fetchImpl(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: 'application/json', ...headers },
      });

      const text = await res.text();
      let body = null;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = null;
        }
      }

      if (res.ok) return body;

      const upstreamMessage = body?.error?.message || body?.reason || body?.error || res.statusText;

      if (res.status === 429) {
        lastError = providerRateLimited(label);
      } else if (res.status >= 500 && res.status !== 501 && res.status !== 505) {
        lastError = providerError(label, { status: res.status, message: upstreamMessage });
      } else {
        // 4xx from the provider usually means bad coordinates or a bad key;
        // retrying will not help.
        throw providerError(label, { status: res.status, message: upstreamMessage });
      }
    } catch (err) {
      if (err instanceof AppError) {
        if (!isRetryable(err) || attempt === retries) throw err;
        lastError = err;
        continue;
      }
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        lastError = providerTimeout(label);
      } else {
        lastError = providerError(label, { message: err?.message || 'Network error' });
      }
    }
  }

  throw lastError ?? providerError(label);
}

function isRetryable(err) {
  return err.code === 'provider_timeout' || err.code === 'provider_rate_limited' || (err.code === 'provider_error' && (err.details?.upstream_status ?? 500) >= 500);
}
