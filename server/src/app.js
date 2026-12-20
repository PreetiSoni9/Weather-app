import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createWeatherRouter } from './routes/weather.routes.js';
import { createLocationRouter } from './routes/location.routes.js';
import { createAlertsRouter } from './routes/alerts.routes.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/validate.js';

export function createApp({ config, weatherService, geocodingService, logger = console }) {
  const app = express();
  app.disable('x-powered-by');
  // Required behind Render/other reverse proxies so rate limiting sees client IPs.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true); // same-origin / curl / server-to-server
        if (config.allowedOrigins.length === 0) return callback(null, false);
        return callback(null, config.allowedOrigins.includes(origin));
      },
    }),
  );

  app.use(express.json({ limit: '10kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: config.rateLimitPerMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: { code: 'rate_limited', message: 'Too many requests. Please wait a minute and try again.' },
      }),
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      provider: weatherService.providerId,
      alerts_enabled: Boolean(config.weatherapiKey) || config.nwsAlertsEnabled !== false,
      forecast_days: config.forecastDays,
      time: new Date().toISOString(),
    });
  });

  app.use('/api/weather', createWeatherRouter({ weatherService }));
  app.use('/api/location', createLocationRouter({ geocodingService }));
  app.use('/api/alerts', createAlertsRouter({ weatherService }));

  // Unknown API routes should be a JSON 404, never the SPA shell.
  app.use('/api', notFoundHandler);

  // Optionally serve the built frontend (single-service deployment).
  const indexHtml = path.join(config.webDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(config.webDist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler(logger));

  return app;
}
