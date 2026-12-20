/**
 * Application error types. Every error surfaced to the client has a stable
 * machine-readable `code`, an HTTP status and a human-readable message.
 */
export class AppError extends Error {
  constructor(message, { status = 500, code = 'internal_error', details, expose = true, cause } = {}) {
    super(message, { cause });
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = expose;
  }
}

export const badRequest = (message = 'Invalid request.', details) =>
  new AppError(message, { status: 400, code: 'bad_request', details });

export const notFound = (message = 'The requested resource was not found.') =>
  new AppError(message, { status: 404, code: 'not_found' });

export const rateLimited = (message = 'Too many requests. Please slow down.') =>
  new AppError(message, { status: 429, code: 'rate_limited' });

export const providerTimeout = (provider) =>
  new AppError(`The weather provider (${provider}) did not respond in time.`, {
    status: 504,
    code: 'provider_timeout',
    details: { provider },
  });

export const providerError = (provider, { status, message } = {}) =>
  new AppError(`The weather provider (${provider}) could not satisfy the request.`, {
    status: 502,
    code: 'provider_error',
    details: { provider, upstream_status: status, upstream_message: message },
  });

export const providerRateLimited = (provider) =>
  new AppError(`The weather provider (${provider}) is rate limiting requests.`, {
    status: 503,
    code: 'provider_rate_limited',
    details: { provider },
  });

export const serviceUnavailable = (message = 'The service is temporarily unavailable.') =>
  new AppError(message, { status: 503, code: 'service_unavailable' });
