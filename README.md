# WeatherWise

A responsive weather web app: current conditions, a 24-hour forecast, a 7-day forecast, city search, and **official** severe-weather alerts — built from the PRD (`WeatherWise_PRD_with_Architecture`).

**Live:** <https://weatherwise-nu-eight.vercel.app> · **Repository:** <https://github.com/PreetiSoni9/Weather-app>

<p>
  <img src="docs/screenshot-desktop.png" alt="WeatherWise desktop view" width="720" />
</p>
<img src="docs/screenshot-mobile.png" alt="WeatherWise mobile view" width="260" />

## What it does

| PRD requirement | Status | Where |
| --- | --- | --- |
| Current conditions (temp, feels-like, humidity, wind, condition, updated time) | ✅ | `server/src/providers/*`, `web/src/components/CurrentWeatherCard.jsx` |
| Browser location permission with a useful fallback when denied/unavailable | ✅ | `web/src/hooks/useGeolocation.js`, `web/src/App.jsx` |
| City search → suggestions → coordinates → weather | ✅ | `GET /api/location/search`, `web/src/components/SearchBar.jsx` |
| Return to current location | ✅ | "Use my location" button |
| Upcoming 24 hours with conditions and precipitation probability | ✅ | `GET /api/weather/hourly`, `HourlyForecast.jsx` |
| 7-day highs/lows, conditions, precipitation probability | ✅ | `GET /api/weather/weekly`, `DailyForecast.jsx` |
| Official weather alerts with type, severity, area, source, validity, details | ✅ (P1) | `GET /api/alerts`, `AlertsPanel.jsx` |
| Honest "alerts unavailable" / "no alerts" states — never invented warnings | ✅ | `server/src/services/alerts.service.js` |
| Loading, error, no-results, location-denied, stale-data states | ✅ | `Skeleton`, `ErrorState`, `AlertsPanel`, stale fallback in `weather.service.js` |
| Responsive mobile / tablet / desktop | ✅ | Tailwind breakpoints, tested at 390 px and 1366 px |
| Accessibility (semantic landmarks, keyboard, contrast, reduced motion) | ✅ | 0 axe-core violations (WCAG 2 A/AA + best practices) |
| Dynamic data, nothing hardcoded | ✅ | Live provider calls only |

## Architecture

```
 Browser (React 19 + Tailwind v4, served by Vite)
   │  geolocation · city search · dashboard · alerts
   │  HTTPS / REST + JSON
   ▼
 Backend API (Node.js 22 + Express 5)
   │  validation (zod) · rate limiting · normalisation · caching · error handling
   ├── Weather provider adapter  ──►  WeatherAPI.com  or  Open-Meteo
   ├── Geocoding adapter         ──►  WeatherAPI search  or  Open-Meteo Geocoding
   ├── Alert providers           ──►  WeatherAPI alerts (when plan/region allows)
   │                                  then NOAA/NWS (official, US coordinates, no key)
   └── In-memory TTL cache       ──►  fresh hit → cached response
                                      provider failure → stale copy flagged `stale: true`
```

**One bundle per coordinate.** `current`, `hourly`, `weekly` and `alerts` are slices of a single normalised provider bundle cached for 10 minutes (alerts for 5 minutes). Four parallel frontend requests therefore cost **one** upstream call per location per TTL, and provider schemas stay isolated inside adapters.

### Project layout

```
Weather-app/
├── server/                      Express API (ESM)
│   ├── src/
│   │   ├── app.js               express app (helmet, cors, rate limit, routes, static SPA)
│   │   ├── bootstrap.js         wires config, providers, caches and the app (shared entry)
│   │   ├── index.js             standalone server + graceful shutdown
│   │   ├── config.js            env parsing/validation
│   │   ├── lib/                 cache, http client (timeout+retry), errors, condition maps
│   │   ├── middleware/          zod validation, error handler
│   │   ├── providers/           weatherapi.js, open-meteo.js, nws.js, index.js
│   │   ├── services/            weather.service, alerts.service, geocoding.service
│   │   └── routes/              weather, location, alerts
│   └── test/                    node:test suites + fixtures (42 tests)
├── web/                         React app (Vite 8, Tailwind CSS v4)
│   └── src/
│       ├── App.jsx              location flow, unit toggle, layout, notices
│       ├── api.js               typed-ish fetch client with error envelope handling
│       ├── hooks/               useGeolocation, useWeather (auto-refresh 10 min)
│       ├── lib/format.js        °C/°F, local-time and alert-format helpers
│       └── components/          SearchBar, CurrentWeatherCard, HourlyForecast,
│                                DailyForecast, AlertsPanel, Skeleton, ErrorState,
│                                WeatherIcon, UiIcon
├── api/                         Vercel serverless entry point (wraps the Express app)
├── docs/                        screenshots
├── render.yaml                  single-service Render blueprint
├── vercel.json                  Vercel build + /api/* rewrite config
└── .env.example                 backend configuration template
```

## Quick start

Requires **Node.js ≥ 20.11** (developed on 22.14).

```bash
npm run setup          # installs root (concurrently), server and web dependencies
cp .env.example .env   # optional — works with no key using Open-Meteo
npm run dev            # API on :3001, Vite dev server on :5173 (proxies /api)
```

Open <http://localhost:5173>.

To use WeatherAPI (and enable its alert feed where covered), set `WEATHERAPI_KEY` in `.env`.
Without a key the app still delivers everything except alerts, using Open-Meteo. To try the production build in one process:

```bash
npm run build && npm start   # serves API + built frontend on http://localhost:3001
```

### Configuration

Backend (`.env` — see `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | API port |
| `WEATHER_PROVIDER` | `auto` | `auto` (WeatherAPI if key, else Open-Meteo), `weatherapi`, `open-meteo` |
| `WEATHERAPI_KEY` | — | WeatherAPI key; also enables the WeatherAPI alert source |
| `FORECAST_DAYS` | `7` | Forecast window requested (1–7) |
| `CACHE_TTL_SECONDS` | `600` | Fresh cache lifetime for weather bundles |
| `GEOCODE_CACHE_TTL_SECONDS` | `3600` | City-search cache lifetime |
| `REQUEST_TIMEOUT_MS` | `8000` | Upstream timeout (one retry on 5xx/429/network) |
| `RATE_LIMIT_PER_MINUTE` | `60` | Per-IP limit on `/api` (returns the standard error envelope) |
| `ALLOWED_ORIGINS` | localhost:5173 | CORS allowlist; empty = same-origin only |
| `NWS_ALERTS_ENABLED` | `true` | Official US alerts via NOAA/NWS (no key needed) |
| `NWS_USER_AGENT` | WeatherWise/1.0 … | Identify your deployment to api.weather.gov |

Frontend (`web/.env`, optional — see `web/.env.example`): `VITE_API_BASE_URL` (blank = same origin), and `VITE_DEFAULT_*` for the fallback city.

## API

All endpoints return JSON; errors always use `{ "error": { "code", "message", "details"? } }`. Coordinates are validated (`lat` −90..90, `lon` −180..180) and bad input yields `400 bad_request` with field-level details. Every weather response carries `meta`:

```json
{ "provider": "weatherapi", "provider_label": "WeatherAPI", "forecast_days": 7,
  "alerts_provider": "NWS", "alerts_coverage": "available",
  "fetched_at": "2026-12-20T10:14:06.262Z", "cached": false, "stale": false, "age_seconds": 3 }
```

| Endpoint | Returns |
| --- | --- |
| `GET /api/health` | `{ status, provider, alerts_enabled, forecast_days, time }` |
| `GET /api/weather/current?lat=&lon=[&name=]` | `{ location, current, meta }` |
| `GET /api/weather/hourly?lat=&lon=` | `{ location, hours[24], meta }` |
| `GET /api/weather/weekly?lat=&lon=` | `{ location, days[7], meta }` |
| `GET /api/alerts?lat=&lon=` | `{ location, alerts, meta }` |
| `GET /api/location/search?q=&limit=` | `{ query, count, results[] }` |

<details>
<summary>Example: <code>GET /api/weather/current?lat=12.9716&lon=77.5946</code></summary>

```json
{
  "location": { "name": "Bangalore", "region": "Karnataka", "country": "India",
                "lat": 12.983, "lon": 77.583, "timezone": "Asia/Kolkata", "localtime": "2026-12-20T15:44" },
  "current": { "temperature_c": 25.5, "feels_like_c": 24.5, "humidity_percent": 44,
               "wind_speed_kmh": 11.5, "wind_direction": "ENE", "pressure_mb": 1014,
               "uv_index": 1.5, "visibility_km": 10, "precipitation_mm": 0,
               "condition": { "text": "Smoky haze", "icon": "cloudy", "code": 1036 },
               "is_day": true, "observed_at": "2026-12-20T10:00:00.000Z" },
  "meta": { "provider": "weatherapi", "cached": false, "stale": false, "age_seconds": 0 }
}
```
</details>

<details>
<summary>Example: <code>GET /api/alerts</code> shapes</summary>

```json
// Active verified alerts
{ "alerts": { "available": true, "coverage": "available", "provider": "NOAA National Weather Service",
  "items": [{ "id": "…", "event": "Tornado Warning", "severity": "extreme", "severity_label": "Extreme",
              "areas": "Cleveland, OK; McClain, OK", "effective": "…", "expires": "…",
              "description": "…", "instruction": "…", "source": "NWS Norman OK" }] } }

// Covered region, nothing active
{ "alerts": { "available": true, "coverage": "available", "provider": "NOAA National Weather Service", "items": [] } }

// No verified source covers this region — displayed as "unavailable", never invented
{ "alerts": { "available": false, "coverage": "unavailable", "provider": "WeatherAPI", "items": [],
              "note": "WeatherAPI does not publish alerts for this region or plan." } }
```
</details>

**Errors:** `bad_request` 400 · `not_found` 404 · `rate_limited` 429 · `provider_error` 502 · `provider_timeout` 504 · `provider_rate_limited` / `service_unavailable` 503 · `internal_error` 500.

## About alerts (read before launch)

- Alerts are only ever shown from verified sources, using their own words, area and validity window. Expired and test alerts are dropped; cancel messages are ignored.
- **WeatherAPI** returns an `alerts` block only where its plan/region supports it; the key used during development returned none (the field was absent for India, the US, the UK, France and Japan), which the API reports as `coverage: "unavailable"` with a specific note.
- **NOAA/NWS** (`api.weather.gov`, free, no key) is used as the official source for **US coordinates** whenever WeatherAPI has no alert data. It covers the US and territories only. Set a real contact address in `NWS_USER_AGENT` before deploying.
- For other regions with no alert coverage, the UI says so explicitly and explains that the app does not generate warnings.

## Testing

```bash
npm test            # 42 node:test cases — normalisers, cache, services, API routes
```

Covers: provider field mapping against captured-shape fixtures (WeatherAPI, Open-Meteo, NWS), 24-hour slicing, alert severity/expiry handling, cache TTL + stale window, cache-hit behaviour, stale fallback on provider failure, alert provider fallback chain, request validation errors, JSON error envelopes, and that unexpected errors never leak internals.

Manual/UI checks performed: live weather from both providers, geolocation-denied fallback, city search + selection, unit toggle (°C/°F), active-alert rendering + expandable details (via a mocked NWS feed), 390 px mobile and 1366 px desktop layouts (no horizontal overflow), 0 axe-core WCAG violations, 0 console errors.

## Deployment

### Vercel (current production — single project, frontend + API)

Live at <https://weatherwise-nu-eight.vercel.app>. One Vercel project serves the static SPA (`web/dist`) and the API as a Node serverless function (`api/index.js`, which wraps the same Express app through `server/src/bootstrap.js`). `vercel.json` defines the install/build commands, output directory, and the `/api/*` → `/api` rewrite. Caches live at module scope, so they persist across invocations on a warm function instance.

- **Environment variables** (Project → Settings → Environment Variables): `WEATHER_PROVIDER=auto`, `FORECAST_DAYS=7`, `NWS_USER_AGENT=WeatherWise/1.0 (https://github.com/PreetiSoni9/Weather-app)`. Add `WEATHERAPI_KEY` there, then redeploy, to switch the primary provider to WeatherAPI.
- **Redeploy from this repo:** `npx vercel deploy --prod` (after `npx vercel link --project weatherwise` once). Connect the Vercel project to `PreetiSoni9/Weather-app` in the Vercel dashboard to deploy automatically on every push to `main`.

### Render / any Node host (single service)

The Express server can also serve the built SPA and the API on one origin (`render.yaml` is ready):

```bash
npm run build        # produces web/dist (build output is git-ignored)
npm start            # NODE_ENV=production, serves everything on $PORT
```

On Render: *New → Blueprint* → pick this repo → set `WEATHERAPI_KEY` when prompted. `GET /api/health` is the health check.

### Split deployment

1. Deploy the backend (`npm start`) on Render/other host; note the URL, e.g. `https://weatherwise-api.onrender.com`.
2. Deploy `web/` on Vercel with root directory `web`, build `npm run build`, output `dist`, and env `VITE_API_BASE_URL=https://weatherwise-api.onrender.com`.
3. Set `ALLOWED_ORIGINS=https://<your-frontend>.vercel.app` on the backend.

## Security & privacy notes

- **Rotate the credentials that were shared in the PRD document.** The WeatherAPI key, GitHub PAT (`github_pat_…`) and Vercel token (`vcp_…`) were distributed in plain text and must be treated as compromised: revoke them at github.com/settings/tokens and vercel.com/account/tokens, and issue new ones. None of them are stored in this repository or in Vercel's environment variables.
- Provider secrets live only in `.env` / host environment variables; `.env*` is git-ignored (`.env.example` is safe to commit).
- The browser never talks to a provider directly — rate limits, validation and normalisation sit on the server.
- HTTPS is required for browser geolocation in production (localhost counts as a secure context).
- Precise geolocation is used for the current session only and is **not** persisted; only a city the user explicitly searches for is saved locally (for convenience), alongside the unit preference. Nothing is stored server-side.
- Security headers via Helmet (CSP, no `X-Powered-By`, frame-ancestors none), CORS allowlist, 10 kb JSON body cap, input validation, 60 req/min/IP rate limit, upstream timeouts with one retry.

## Known limitations / next steps

- Cache is per-process memory. Horizontal scaling or multiple instances would need Redis (the cache class is a drop-in seam).
- Alerts outside the US depend on a WeatherAPI plan/region that publishes them; a regional CAP feed adapter can be added behind `alerts.service`.
- No user accounts, saved locations, push notifications, radar/maps, or AI recommendations — all explicitly out of scope for V1 in the PRD.
- Metrics (DAU, time-to-first-weather, forecast views, alert display rate) are instrumented on the server as structured access logs only; add a product analytics sink before launch to track the PRD goals.
