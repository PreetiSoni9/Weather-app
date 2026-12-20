import { AppError } from '../lib/errors.js';

export function errorHandler(logger = console) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, _next) => {
    if (err instanceof AppError) {
      if (err.status >= 500) logger.warn?.(`[error] ${req.method} ${req.originalUrl} -> ${err.status} ${err.code}: ${err.message}`);
      return res.status(err.status).json({
        error: {
          code: err.code,
          message: err.expose ? err.message : 'Something went wrong.',
          ...(err.details ? { details: err.details } : {}),
        },
      });
    }

    logger.error?.(`[error] Unhandled failure on ${req.method} ${req.originalUrl}:`, err);
    return res.status(500).json({
      error: { code: 'internal_error', message: 'Something went wrong on our side.' },
    });
  };
}
