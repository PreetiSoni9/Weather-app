import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors.js';

export const coordsQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90, 'lat must be between -90 and 90').max(90, 'lat must be between -90 and 90'),
  lon: z.coerce.number().finite().min(-180, 'lon must be between -180 and 180').max(180, 'lon must be between -180 and 180'),
  name: z.string().trim().max(80).optional(),
});

export const searchQuerySchema = z.object({
  q: z
    .string({ error: 'q is required' })
    .trim()
    .min(2, 'q must be at least 2 characters')
    .max(80, 'q must be at most 80 characters'),
  limit: z.coerce.number().int().min(1).max(10).default(6),
});

/**
 * Validates req.query (or another source) against a zod schema and stores the
 * parsed values on req.validated. Invalid input becomes a 400 with details.
 */
export function validateQuery(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || '(query)',
        message: issue.message,
      }));
      return next(badRequest('Invalid request parameters.', details));
    }
    req.validated = parsed.data;
    return next();
  };
}

export function notFoundHandler(req, _res, next) {
  next(notFound(`No route matches ${req.method} ${req.path}`));
}
