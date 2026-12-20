import { Router } from 'express';
import { searchQuerySchema, validateQuery } from '../middleware/validate.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createLocationRouter({ geocodingService }) {
  const router = Router();

  router.get('/search', validateQuery(searchQuerySchema), wrap(async (req, res) => {
    const { q, limit } = req.validated;
    const { query, results } = await geocodingService.search(q, { limit });
    res.json({ query, count: results.length, results });
  }));

  return router;
}
