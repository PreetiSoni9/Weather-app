import { Router } from 'express';
import { coordsQuerySchema, validateQuery } from '../middleware/validate.js';

/** Express 5 forwards rejected async handlers to the error middleware. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createWeatherRouter({ weatherService }) {
  const router = Router();
  const withCoords = validateQuery(coordsQuerySchema);

  router.get('/current', withCoords, wrap(async (req, res) => {
    const { lat, lon, name } = req.validated;
    const bundle = await weatherService.getBundle({ lat, lon, name });
    res.json({ location: bundle.location, current: bundle.current, meta: bundle.meta });
  }));

  router.get('/hourly', withCoords, wrap(async (req, res) => {
    const { lat, lon, name } = req.validated;
    const bundle = await weatherService.getBundle({ lat, lon, name });
    res.json({ location: bundle.location, hours: bundle.hourly.hours, meta: bundle.meta });
  }));

  router.get('/weekly', withCoords, wrap(async (req, res) => {
    const { lat, lon, name } = req.validated;
    const bundle = await weatherService.getBundle({ lat, lon, name });
    res.json({ location: bundle.location, days: bundle.weekly.days, meta: bundle.meta });
  }));

  router.get('/alerts', withCoords, wrap(async (req, res) => {
    const { lat, lon, name } = req.validated;
    const bundle = await weatherService.getBundle({ lat, lon, name });
    res.json({ location: bundle.location, alerts: bundle.alerts, meta: bundle.meta });
  }));

  return router;
}
