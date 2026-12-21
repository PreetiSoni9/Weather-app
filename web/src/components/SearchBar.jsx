import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { UiIcon } from './UiIcon.jsx';

const LISTBOX_ID = 'city-search-results';

function optionId(index) {
  return `city-option-${index}`;
}

function placeLabel(r) {
  return [r.region, r.country].filter(Boolean).join(', ');
}

export function SearchBar({ onSelect }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  const trimmed = query.trim();

  // Debounced, abortable city lookup.
  useEffect(() => {
    if (trimmed.length < 2) {
      setResults([]);
      setStatus('idle');
      setError(null);
      setOpen(false);
      return undefined;
    }

    const controller = new AbortController();
    setStatus('loading');
    setOpen(true);
    setError(null);

    const timer = setTimeout(() => {
      api
        .search(trimmed, { signal: controller.signal })
        .then((res) => {
          setResults(res.results || []);
          setActiveIndex(-1);
          setStatus('done');
          setOpen(true);
        })
        .catch((err) => {
          if (err?.name === 'AbortError') return;
          setResults([]);
          setError(err?.message || 'Search is unavailable right now.');
          setStatus('error');
        });
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  // Close the popup on outside interaction.
  useEffect(() => {
    function handlePointer(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', handlePointer);
    return () => document.removeEventListener('pointerdown', handlePointer);
  }, []);

  function select(location) {
    onSelect(location);
    setQuery('');
    setResults([]);
    setStatus('idle');
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (event.key === 'Enter') {
      const pick = activeIndex >= 0 ? results[activeIndex] : results.length === 1 ? results[0] : null;
      if (pick) {
        event.preventDefault();
        select(pick);
      }
    }
  }

  const showPopup = open && trimmed.length >= 2;
  const showLoadingRow = status === 'loading' && results.length === 0;
  const showEmpty = status === 'done' && results.length === 0;
  const showError = status === 'error';

  return (
    <div ref={rootRef} className="relative w-full">
      <div className="relative">
        <UiIcon name="search" className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-sky-300/70" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search for a city"
          aria-expanded={showPopup}
          aria-controls={LISTBOX_ID}
          aria-autocomplete="list"
          aria-activedescendant={showPopup && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          autoComplete="off"
          spellCheck="false"
          placeholder="Search for a city…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => trimmed.length >= 2 && setOpen(true)}
          onKeyDown={handleKeyDown}
          className="w-full rounded-2xl border border-sky-200/15 bg-[#06142f]/70 py-3.5 pr-12 pl-12 text-base text-sky-50 placeholder:text-slate-400 transition outline-none focus:border-sky-300/60 focus:bg-[#0a1d40]/80 focus:ring-4 focus:ring-sky-400/10"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-xl p-2 text-slate-400 transition hover:bg-sky-300/10 hover:text-white"
          >
            <UiIcon name="close" className="h-4 w-4" />
          </button>
        )}
      </div>

      {showPopup && (
        <div className="animate-fade-in absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-sky-200/15 bg-[#05122b]/95 shadow-[0_30px_80px_-20px_rgba(2,8,23,0.95)] backdrop-blur-xl">
          {showLoadingRow && (
            <p className="flex items-center gap-3 px-4 py-4 text-sm text-slate-300">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" aria-hidden="true" />
              Searching for “{trimmed}”…
            </p>
          )}

          {showError && (
            <p role="alert" className="px-4 py-4 text-sm text-rose-200">
              Couldn’t search right now. {error}
            </p>
          )}

          {showEmpty && (
            <p className="px-4 py-4 text-sm text-slate-300">
              No locations found for “{trimmed}”. Check the spelling or try a nearby city.
            </p>
          )}

          {results.length > 0 && (
            <ul id={LISTBOX_ID} role="listbox" aria-label="City suggestions" className="max-h-80 overflow-y-auto py-1">
              {results.map((r, index) => (
                <li
                  key={r.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    select(r);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex cursor-pointer items-center gap-3 px-4 py-3 text-sm transition ${
                    index === activeIndex ? 'bg-sky-400/15' : 'hover:bg-sky-300/[0.06]'
                  }`}
                >
                  <UiIcon name="mapPin" className="h-4 w-4 shrink-0 text-sky-300" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-100">{r.name}</span>
                    {placeLabel(r) && <span className="block truncate text-xs text-slate-400">{placeLabel(r)}</span>}
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                    {r.lat.toFixed(1)}°, {r.lon.toFixed(1)}°
                  </span>
                </li>
              ))}
            </ul>
          )}

          {status === 'loading' && results.length > 0 && (
            <p className="border-t border-sky-200/10 px-4 py-2 text-xs text-slate-400" aria-live="polite">
              Updating results…
            </p>
          )}
        </div>
      )}
    </div>
  );
}
