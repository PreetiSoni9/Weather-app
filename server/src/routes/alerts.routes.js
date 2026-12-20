import { Router } from 'express';
import { coordsQuerySchema, validateQuery } from '../middleware/validate.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createAlertsRouter({ weatherService }) {
  const router = Router();

  router.get('/', validateQuery(coordsQuerySchema), wrap(async (req, res) => {
    const { lat, lon, name } = req.validated;
    const bundle = await weatherService.getBundle({ lat, lon, name });
    res.json({ location: bundle.location, alerts: bundle.alerts, meta: bundle.meta });
  }));

  return router;
}
