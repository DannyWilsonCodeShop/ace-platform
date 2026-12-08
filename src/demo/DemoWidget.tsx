import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Demo, DemoTheme } from '../utils/demoApi';
import { initialState, reduce, type Event, type State } from './demoMachine';
import { clipPathFor } from './slider';

export const REVEAL_MS = 1800;
const SLOW_MS = 8000;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function decodeImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().then(() => resolve(), () => reject(new Error('decode failed')));
    } else {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('load failed'));
    }
  });
}

function Swatch({ theme, onError }: { theme: DemoTheme; onError: () => void }) {
  const [swatchFailed, setSwatchFailed] = useState(false);
  const swatchUrl = theme.swatch?.url;
  useEffect(() => { setSwatchFailed(false); }, [swatchUrl]);
  if (swatchUrl && !swatchFailed) {
    return (
      <img
        src={swatchUrl}
        alt={theme.swatch?.alt ?? theme.alt}
        className="h-16 w-16 rounded-lg object-cover"
        onError={() => { setSwatchFailed(true); onError(); }}
      />
    );
  }
  // Fallback: zoomed close-up so the tree outline is not visible.
  return (
    <span className="block h-16 w-16 overflow-hidden rounded-lg">
      <img
        src={theme.url}
        alt={theme.alt}
        className="h-full w-full object-cover"
        style={{ transform: 'scale(2.8)', transformOrigin: '50% 55%' }}
        onError={onError}
      />
    </span>
  );
}

interface DemoWidgetProps {
  demo: Demo;
  onBack: () => void;
  onRefresh?: () => Promise<Demo | null>;
  /** Pixels of page chrome above the widget (header, page padding, notes). Caps the stage height on large screens. */
  topOffset?: number;
}

export function DemoWidget({ demo, onBack, onRefresh, topOffset = 72 }: DemoWidgetProps) {
  const [data, setData] = useState<Demo>(demo);
  const [reduced] = useState<boolean>(prefersReducedMotion);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const refreshed = useRef(false);

  useEffect(() => { setData(demo); }, [demo]);

  const themeIds = useMemo(() => data.themes.map((t) => t.id), [data.themes]);
  const optsRef = useRef({ reducedMotion: reduced, themeIds });
  optsRef.current = { reducedMotion: reduced, themeIds };
  const [state, dispatch] = useReducer(
    (s: State, e: Event) => reduce(s, e, optsRef.current),
    undefined,
    initialState,
  );

  const theme = data.themes.find((t) => t.id === state.themeId) ?? null;
  const themeUrl = theme?.url;

  // Preload and decode all images on mount.
  useEffect(() => {
    [
      data.before.url,
      ...data.themes.map((t) => t.url),
      ...data.themes.map((t) => t.swatch?.url).filter((u): u is string => !!u),
    ].forEach((u) => { decodeImage(u).catch(() => {}); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImageError = useCallback(async () => {
    if (refreshed.current || !onRefresh) { setFailed(true); return; }
    refreshed.current = true;
    try {
      const next = await onRefresh();
      if (next) { setData(next); setFailed(false); } else setFailed(true);
    } catch {
      setFailed(true);
    }
  }, [onRefresh]);

  // Reveal once both the timer and the image decode are done.
  useEffect(() => {
    if (state.phase !== 'transforming' || !themeUrl) return;
    let cancelled = false;
    setSlow(false);
    const slowTimer = window.setTimeout(() => { if (!cancelled) setSlow(true); }, SLOW_MS);
    const wait = new Promise<void>((r) => window.setTimeout(r, REVEAL_MS));
    Promise.all([wait, decodeImage(themeUrl)])
      .then(() => { if (!cancelled) { setSlow(false); dispatch({ type: 'done' }); } })
      .catch(() => { if (!cancelled) { setSlow(true); void handleImageError(); } });
    return () => { cancelled = true; window.clearTimeout(slowTimer); };
  }, [state.phase, state.themeId, themeUrl, attempt, handleImageError]);

  const transforming = state.phase === 'transforming';
  const revealed = state.phase === 'revealed' && theme;
  const label = revealed && theme ? theme.name : 'Before';

  return (
    <section
      className="w-full max-w-full overflow-x-hidden px-4 py-4 md:px-8"
      aria-label="Demo"
      style={{ ['--demo-offset' as string]: `${topOffset}px` }}
    >
      <div className="mx-auto flex w-full max-w-lg flex-col lg:grid lg:max-w-4xl lg:grid-cols-[auto_22rem] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:justify-center lg:gap-x-8">
        <p className="order-1 mb-3 text-center text-sm text-gray-300 lg:col-start-2 lg:row-start-1 lg:mb-4 lg:text-left">
          {state.phase === 'before' ? 'Choose a designer theme' : 'Example transformation'}
        </p>

        <div
          className="relative order-2 mx-auto w-[min(100%,calc(60dvh*0.8))] overflow-hidden rounded-xl bg-[#1e1e1e] lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:mx-0 lg:w-auto lg:[height:calc(100dvh-var(--demo-offset)-2rem)]"
          style={{ aspectRatio: '4 / 5' }}
        >
          <img
            src={data.before.url}
            alt={data.before.alt}
            className="absolute inset-0 h-full w-full object-cover"
            onError={handleImageError}
          />
          {revealed && theme && (
            <>
              <img
                key={theme.id}
                src={theme.url}
                alt={theme.alt}
                className={`absolute inset-0 h-full w-full object-cover ${reduced ? '' : 'demo-reveal'}`}
                style={{ clipPath: clipPathFor(state.slider) }}
                onError={handleImageError}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90"
                style={{ left: `${state.slider}%` }}
              />
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={state.slider}
                aria-label="Compare before and after"
                onChange={(e) => dispatch({ type: 'slide', value: Number(e.target.value) })}
                className="absolute bottom-2 left-2 right-2 h-11 w-[calc(100%-1rem)] cursor-ew-resize accent-[#7b2ff7]"
              />
              <span className="absolute left-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">{theme.name}</span>
              <span className="absolute right-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">Before</span>
            </>
          )}
          {!revealed && (
            <span className="absolute left-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
              {transforming && theme ? theme.name : label}
            </span>
          )}
          {transforming && !reduced && (
            <div
              role="status"
              className="demo-shimmer absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 text-center backdrop-blur-sm"
            >
              <span aria-hidden="true" className="demo-sparkle text-3xl">✨</span>
              <p className="font-semibold">Designing your tree…</p>
              {slow && (
                <>
                  <p className="text-sm text-gray-200">Taking longer than usual.</p>
                  <button type="button" className="btn-pill" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
                </>
              )}
            </div>
          )}
        </div>

        {failed && (
          <p role="alert" className="order-2 mt-3 text-center lg:col-start-2 text-sm text-ace-magenta">Refresh to reload the images.</p>
        )}

        <div className="order-4 -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0 lg:col-start-2 lg:row-start-2 lg:mt-0 lg:grid-cols-2">
          {data.themes.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={state.themeId === t.id}
              disabled={transforming}
              onClick={() => dispatch({ type: 'select', themeId: t.id })}
              className={`flex min-h-[44px] min-w-[104px] shrink-0 flex-col items-center gap-1 rounded-xl border-2 p-1.5 text-xs md:min-w-0 ${
                state.themeId === t.id ? 'border-ace-purple bg-white/10' : 'border-transparent bg-[#1e1e1e]'
              } disabled:opacity-60`}
            >
              <Swatch theme={t} onError={handleImageError} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>

        <div className="order-3 mt-4 flex flex-wrap justify-center gap-3 lg:col-start-2 lg:row-start-3 lg:justify-start">
          <button type="button" className="btn-pill" disabled={transforming} onClick={() => dispatch({ type: 'reset' })}>
            Start over
          </button>
          <button type="button" className="btn-pill" onClick={onBack}>Back to proposal</button>
        </div>
      </div>
    </section>
  );
}
