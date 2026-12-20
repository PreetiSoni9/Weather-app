/**
 * Vercel serverless entry point.
 *
 * The whole Express app (validation, rate limiting, provider adapters,
 * caches) is exported as a single Node function and reached through the
 * rewrite in vercel.json: /api/* -> /api/index.
 *
 * The TTL caches live at module scope, so they survive between invocations
 * on the same warm serverless instance.
 */
import { createAppFromConfig } from '../server/src/bootstrap.js';

const { app } = createAppFromConfig();

export default app;
