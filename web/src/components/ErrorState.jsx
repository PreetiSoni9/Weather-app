import { UiIcon } from './UiIcon.jsx';

export function ErrorState({ message, code, onRetry, retrying }) {
  const isNetwork = code === 'network_error';
  return (
    <section className="card animate-fade-up mx-auto max-w-xl p-8 text-center" role="alert" aria-live="assertive">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
        <UiIcon name={isNetwork ? 'wifiOff' : 'alertTriangle'} className="h-7 w-7" />
      </span>
      <h2 className="mt-5 text-xl font-bold text-white">
        {isNetwork ? 'You appear to be offline' : 'We couldn’t load the weather'}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-300">
        {message || 'The weather service is temporarily unavailable. Please try again in a moment.'}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex items-center gap-2 rounded-2xl bg-sky-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-60"
        >
          <UiIcon name="refresh" className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
          {retrying ? 'Trying again…' : 'Try again'}
        </button>
      </div>
      <p className="mt-5 text-xs text-slate-400">You can also search for another city above.</p>
    </section>
  );
}
