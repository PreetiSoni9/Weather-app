import { UiIcon } from './UiIcon.jsx';
import { formatInZone, severityStyle } from '../lib/format.js';

const SEVERITY_RANK = { extreme: 0, severe: 1, moderate: 2, minor: 3, unknown: 4 };

function validityText(alert, timeZone) {
  const start = formatInZone(alert.effective, timeZone);
  const end = formatInZone(alert.expires, timeZone);
  if (start && end) return `${start} → ${end}`;
  if (end) return `Until ${end}`;
  if (start) return `From ${start}`;
  return null;
}

function AlertCard({ alert, timeZone, index }) {
  const style = severityStyle(alert.severity);
  const validity = validityText(alert, timeZone);
  const sourceLine = alert.source || alert.provider || 'Official source';
  const hasDetails = Boolean(alert.description || alert.instruction);

  return (
    <article className={`rounded-2xl border p-4 sm:p-5 ${style.card}`} aria-labelledby={`alert-title-${index}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ${style.badge}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
          {alert.severity_label || style.label}
        </span>
        {alert.category && <span className="chip">{alert.category}</span>}
        {alert.urgency && <span className="chip">{alert.urgency}</span>}
      </div>

      <h3 id={`alert-title-${index}`} className="mt-3 text-base font-bold text-white sm:text-lg">
        {alert.event || alert.headline}
      </h3>
      {alert.headline && alert.headline !== alert.event && (
        <p className="mt-1 text-sm text-slate-200/90">{alert.headline}</p>
      )}

      <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
        {alert.areas && (
          <div>
            <dt className="inline text-slate-400">Affected area: </dt>
            <dd className="inline font-medium text-slate-100">{alert.areas}</dd>
          </div>
        )}
        <div>
          <dt className="inline text-slate-400">Source: </dt>
          <dd className="inline font-medium text-slate-100">{sourceLine}</dd>
        </div>
        {validity && (
          <div className="sm:col-span-2">
            <dt className="inline text-slate-400">In effect: </dt>
            <dd className="inline font-medium text-slate-100">{validity}</dd>
          </div>
        )}
      </dl>

      {hasDetails && (
        <details className="group mt-3">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg text-sm font-semibold text-sky-200 hover:text-white">
            <UiIcon name="chevronDown" className="h-4 w-4 transition group-open:rotate-180" />
            <span className="group-open:hidden">View alert details</span>
            <span className="hidden group-open:inline">Hide details</span>
          </summary>
          <div className="mt-3 space-y-3 border-t border-sky-200/10 pt-3 text-sm leading-relaxed text-slate-200">
            {alert.description && (
              <p className="whitespace-pre-line">{alert.description}</p>
            )}
            {alert.instruction && (
              <div className="rounded-xl border border-sky-200/10 bg-[#030d24]/45 p-3">
                <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">What to do</p>
                <p className="mt-1 whitespace-pre-line text-slate-100">{alert.instruction}</p>
              </div>
            )}
          </div>
        </details>
      )}
    </article>
  );
}

export function AlertsPanel({ alerts, timezone, loading }) {
  if (loading && !alerts) {
    return (
      <section className="card animate-fade-in p-5" aria-label="Weather alerts">
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" aria-hidden="true" />
          Checking for official weather alerts…
        </p>
      </section>
    );
  }

  if (!alerts) return null;

  const items = [...(alerts.items || [])].sort(
    (a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9),
  );

  // Active alerts — prominent, official warnings.
  if (alerts.available && items.length > 0) {
    return (
      <section className="space-y-3" aria-labelledby="alerts-heading" role="region">
        <div className="flex items-center gap-2.5">
          <UiIcon name="alertTriangle" className="h-5 w-5 text-amber-300" />
          <h2 id="alerts-heading" className="text-lg font-semibold text-white">
            Official weather alerts
          </h2>
          <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
            {items.length} active
          </span>
        </div>
        <div className="space-y-3">
          {items.map((alert, index) => (
            <AlertCard key={alert.id || index} alert={alert} timeZone={timezone} index={index} />
          ))}
        </div>
        <p className="text-xs text-slate-400">
          Alerts are issued by official meteorological agencies{alerts.provider ? ` and relayed via ${alerts.provider}` : ''}. Follow
          instructions from local authorities.
        </p>
      </section>
    );
  }

  // Coverage exists, nothing active.
  if (alerts.available) {
    return (
      <section className="card flex items-start gap-3 p-5" aria-label="Weather alerts">
        <span className="mt-0.5 rounded-xl bg-emerald-400/10 p-2 text-emerald-300 ring-1 ring-emerald-300/20">
          <UiIcon name="shieldCheck" className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-white">No active weather alerts</h2>
          <p className="mt-0.5 text-sm text-slate-400">
            {alerts.provider || 'The official alert provider'} reports no active warnings for this location right now.
          </p>
        </div>
      </section>
    );
  }

  // No verified alert coverage — say so plainly instead of inventing warnings.
  const notConfigured = alerts.coverage === 'not_configured';
  return (
    <section className="card flex items-start gap-3 p-5" aria-label="Weather alerts">
      <span className="mt-0.5 rounded-xl bg-sky-400/10 p-2 text-sky-300 ring-1 ring-sky-300/15">
        <UiIcon name="info" className="h-5 w-5" />
      </span>
      <div>
        <h2 className="text-sm font-semibold text-white">
          {notConfigured ? 'Weather alerts are not configured' : 'Weather alerts are not available for this location'}
        </h2>
        <p className="mt-0.5 text-sm text-slate-400">
          {alerts.note || 'No official alert source covers this area.'} We only display alerts from verified providers and never generate
          warnings.
        </p>
      </div>
    </section>
  );
}
