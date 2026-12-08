import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { Demo, DemoBrandColors, DemoScene, DemoSliderHandle, DemoTheme } from '../utils/demoApi';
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

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Neutral defaults used only when a brand color is missing or invalid. */
const BRAND_FALLBACK: Record<keyof DemoBrandColors, string> = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  text: '#1A1A1A',
  muted: '#555555',
  primary: '#7B2FF7',
  primaryText: '#FFFFFF',
  accent: '#00B4D8',
  gold: '#E0B040',
};

/** ACE styling used when the demo has no brand. */
const ACE_COLORS: DemoBrandColors = {
  background: '#0F0F0F',
  surface: '#1E1E1E',
  text: '#FFFFFF',
  muted: '#9CA3AF',
  primary: '#7B2FF7',
  primaryText: '#FFFFFF',
  accent: '#00B4D8',
  gold: '#E0B040',
};

const CSS_VAR: Record<keyof DemoBrandColors, string> = {
  background: '--brand-bg',
  surface: '--brand-surface',
  text: '--brand-text',
  muted: '--brand-muted',
  primary: '--brand-primary',
  primaryText: '--brand-primary-text',
  accent: '--brand-accent',
  gold: '--brand-gold',
};

/** Builds CSS custom properties from brand colors, ignoring any value that is not #RRGGBB. */
export function brandVars(colors: Partial<DemoBrandColors> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  (Object.keys(CSS_VAR) as (keyof DemoBrandColors)[]).forEach((k) => {
    const v = colors?.[k];
    out[CSS_VAR[k]] = typeof v === 'string' && HEX.test(v) ? v : BRAND_FALLBACK[k];
  });
  return out;
}

function Sparkle({ className, size = 20 }: { className?: string; size?: number }) {
  return (
    <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="var(--brand-gold)">
      <path d="M12 0c.8 6.2 5.8 11.2 12 12-6.2.8-11.2 5.8-12 12-.8-6.2-5.8-11.2-12-12C6.2 11.2 11.2 6.2 12 0z" />
    </svg>
  );
}

function Swatch({ theme, onError, sizeClass = 'h-16 w-16' }: { theme: DemoTheme; onError: () => void; sizeClass?: string }) {
  const [swatchFailed, setSwatchFailed] = useState(false);
  const swatchUrl = theme.swatch?.url;
  useEffect(() => { setSwatchFailed(false); }, [swatchUrl]);
  if (swatchUrl && !swatchFailed) {
    return (
      <img
        src={swatchUrl}
        alt={theme.swatch?.alt ?? theme.alt}
        className={`${sizeClass} shrink-0 rounded-xl object-cover`}
        onError={() => { setSwatchFailed(true); onError(); }}
      />
    );
  }
  // Fallback: zoomed close-up so the tree outline is not visible.
  return (
    <span className={`block ${sizeClass} shrink-0 overflow-hidden rounded-xl`}>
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

/** Decorative status bar: time, signal, wifi, battery. */
function StatusBar() {
  return (
    <div
      aria-hidden="true"
      className="hidden h-7 shrink-0 items-center justify-between px-5 pt-1 text-[11px] font-semibold lg:flex"
      style={{ background: 'var(--brand-accent)', color: 'var(--brand-primary-text)' }}
    >
      <span>9:41</span>
      <span className="flex items-center gap-1">
        <svg width="16" height="10" viewBox="0 0 16 10" fill="currentColor">
          <rect x="0" y="7" width="3" height="3" rx="0.6" /><rect x="4.3" y="5" width="3" height="5" rx="0.6" />
          <rect x="8.6" y="2.5" width="3" height="7.5" rx="0.6" /><rect x="13" y="0" width="3" height="10" rx="0.6" />
        </svg>
        <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M1 3.5a8.5 8.5 0 0 1 12 0" /><path d="M3.3 6a5.2 5.2 0 0 1 7.4 0" />
          <circle cx="7" cy="8.4" r="0.9" fill="currentColor" stroke="none" />
        </svg>
        <svg width="24" height="11" viewBox="0 0 24 11" fill="none">
          <rect x="0.5" y="0.5" width="20" height="10" rx="3" stroke="currentColor" opacity="0.6" />
          <rect x="2" y="2" width="15" height="7" rx="1.8" fill="currentColor" />
          <rect x="21.5" y="3.5" width="2" height="4" rx="1" fill="currentColor" opacity="0.6" />
        </svg>
      </span>
    </div>
  );
}

/** Rendered height of the slider handle (image or SVG), in px. */
const HANDLE_PX = 42;

/**
 * Positions a decorative slider handle on the track. Renders the brand image when `imageUrl` is set
 * (width follows the image aspect, clamp uses the rendered width) and otherwise the SVG children.
 */
function HandleFrame({ testid, percent, dragging, imageUrl, onImageError, children }: {
  testid: string;
  percent: number;
  dragging: boolean;
  imageUrl: string | null;
  onImageError: () => void;
  children: ReactNode;
}) {
  const [ratio, setRatio] = useState(1);
  const width = imageUrl ? Math.round(HANDLE_PX * ratio) : HANDLE_PX;
  const half = width / 2;
  return (
    <div
      aria-hidden="true"
      data-testid={testid}
      className="pointer-events-none absolute z-10"
      style={{ left: `clamp(${half}px, ${percent}%, calc(100% - ${half}px))`, bottom: 25, width, height: HANDLE_PX, transform: 'translateX(-50%)' }}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={dragging ? 'demo-elf-bob' : undefined}
          style={{ display: 'block', height: HANDLE_PX, width: 'auto', maxWidth: 'none', objectFit: 'contain', pointerEvents: 'none', transformOrigin: '50% 100%' }}
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w > 0 && h > 0) setRatio(w / h);
          }}
          onError={onImageError}
        />
      ) : children}
    </div>
  );
}

/** Decorative cartoon elf that rides the compare slider. Colors come from the brand CSS variables. */
function Elf({ percent, dragging, imageUrl }: { percent: number; dragging: boolean; imageUrl?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <HandleFrame testid="demo-elf" percent={percent} dragging={dragging} imageUrl={imageUrl && !bad ? imageUrl : null} onImageError={() => setBad(true)}>
      <svg
        width={HANDLE_PX}
        height={HANDLE_PX}
        viewBox="0 0 44 44"
        className={dragging ? 'demo-elf-bob' : undefined}
        style={{ overflow: 'visible', display: 'block', transformOrigin: '50% 100%' }}
      >
        {/* arms pushing both sides */}
        <path d="M14 29 L6 27" stroke="var(--brand-primary, #C0222B)" strokeWidth="4" strokeLinecap="round" />
        <path d="M30 29 L38 27" stroke="var(--brand-primary, #C0222B)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="5" cy="27" r="2.4" fill="#F6C9A6" />
        <circle cx="39" cy="27" r="2.4" fill="#F6C9A6" />
        {/* legs and shoes */}
        <rect x="16" y="35" width="4.5" height="5" fill="var(--brand-accent, #2E8B4A)" />
        <rect x="23.5" y="35" width="4.5" height="5" fill="var(--brand-accent, #2E8B4A)" />
        <ellipse cx="17" cy="41" rx="4.2" ry="2.4" fill="var(--brand-gold, #D9A441)" />
        <ellipse cx="27" cy="41" rx="4.2" ry="2.4" fill="var(--brand-gold, #D9A441)" />
        {/* tunic and belt */}
        <path d="M14 26 Q22 23 30 26 L32 37 L12 37 Z" fill="var(--brand-primary, #C0222B)" />
        <rect x="13" y="31" width="18" height="3" fill="var(--brand-gold, #D9A441)" />
        <rect x="20" y="30.5" width="4" height="4" rx="0.8" fill="none" stroke="#fff" strokeWidth="0.8" />
        {/* ears */}
        <path d="M11.5 18 L6 14.5 L12.5 14 Z" fill="#F6C9A6" />
        <path d="M32.5 18 L38 14.5 L31.5 14 Z" fill="#F6C9A6" />
        {/* face */}
        <circle cx="22" cy="18" r="9.5" fill="#F9D3B1" />
        <circle cx="16.8" cy="20.5" r="1.9" fill="#F28B82" opacity="0.65" />
        <circle cx="27.2" cy="20.5" r="1.9" fill="#F28B82" opacity="0.65" />
        <circle cx="18.7" cy="17" r="1.1" fill="#2A1A14" />
        <circle cx="25.3" cy="17" r="1.1" fill="#2A1A14" />
        <path d="M18.6 21.2 Q22 24.4 25.4 21.2" fill="none" stroke="#2A1A14" strokeWidth="1.2" strokeLinecap="round" />
        {/* hat */}
        <path d="M12.5 12 Q22 9 31.5 12 Q29 3.5 33 2 Q23 -1 12.5 12 Z" fill="var(--brand-accent, #2E8B4A)" />
        <rect x="12" y="10.5" width="20" height="4" rx="2" fill="#fff" />
        <circle cx="33.5" cy="2.5" r="2.8" fill="var(--brand-gold, #D9A441)" />
      </svg>
    </HandleFrame>
  );
}

/** Decorative jack-o'-lantern that rides the compare slider. */
function Pumpkin({ percent, dragging, imageUrl }: { percent: number; dragging: boolean; imageUrl?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <HandleFrame testid="demo-pumpkin" percent={percent} dragging={dragging} imageUrl={imageUrl && !bad ? imageUrl : null} onImageError={() => setBad(true)}>
      <svg
        width={HANDLE_PX}
        height={HANDLE_PX}
        viewBox="0 0 44 44"
        className={dragging ? 'demo-elf-bob' : undefined}
        style={{ overflow: 'visible', display: 'block', transformOrigin: '50% 100%' }}
      >
        {/* stem, curly vine and leaf */}
        <path d="M20.5 11 Q21 6 24.5 5 L26 7.5 Q23.5 8 23.5 11 Z" fill="#3E8E41" stroke="#1B3A1E" strokeWidth="1" strokeLinejoin="round" />
        <path d="M25 6.5 Q31 3 33 7.5 Q34.5 11 30.5 11.5" fill="none" stroke="#3E8E41" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M18 10.5 Q12 5.5 8.5 8.5 Q12 12.5 18 11.5 Z" fill="#4CAF50" stroke="#1B3A1E" strokeWidth="0.9" strokeLinejoin="round" />
        {/* ridged body */}
        <ellipse cx="22" cy="26" rx="19" ry="15.5" fill="#F57C00" stroke="#4A2200" strokeWidth="1.6" />
        <path d="M22 10.5 Q13 26 22 41.5" fill="none" stroke="#C25E00" strokeWidth="1.3" />
        <path d="M22 10.5 Q31 26 22 41.5" fill="none" stroke="#C25E00" strokeWidth="1.3" />
        <path d="M12.5 12.5 Q4.5 26 12.5 40" fill="none" stroke="#C25E00" strokeWidth="1.2" />
        <path d="M31.5 12.5 Q39.5 26 31.5 40" fill="none" stroke="#C25E00" strokeWidth="1.2" />
        {/* glowing carved face */}
        <path d="M12.5 21.5 L18 21.5 L15.2 16.5 Z" fill="#FFE066" stroke="#4A2200" strokeWidth="1" strokeLinejoin="round" />
        <path d="M26 21.5 L31.5 21.5 L28.8 16.5 Z" fill="#FFE066" stroke="#4A2200" strokeWidth="1" strokeLinejoin="round" />
        <path d="M21 25 L23 25 L22 27 Z" fill="#FFE066" stroke="#4A2200" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M11.5 29 Q22 40 32.5 29 L29.8 29 L28.2 31.6 L25.8 29.8 L24 33 L22 30.2 L20 33 L18.2 29.8 L15.8 31.6 L14.2 29 Z" fill="#FFE066" stroke="#4A2200" strokeWidth="1" strokeLinejoin="round" />
      </svg>
    </HandleFrame>
  );
}

function SceneIcon({ aspect, index }: { aspect: string; index: number }) {
  const common = { 'aria-hidden': true, width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const kind = aspect === '4:5' ? 'tree' : aspect === '4:3' ? 'house' : index % 2 === 0 ? 'tree' : 'house';
  if (kind === 'tree') {
    return (
      <svg {...common}>
        <path d="M12 3 L6.5 11 H9.5 L5 17 H19 L14.5 11 H17.5 Z" />
        <path d="M12 17 V21" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M3 11 L12 3 L21 11" />
      <path d="M5.5 9.5 V20 H18.5 V9.5" />
      <path d="M10 20 V14 H14 V20" />
    </svg>
  );
}

interface DemoWidgetProps {
  demo: Demo;
  onBack: () => void;
  onRefresh?: () => Promise<Demo | null>;
  /** Pixels of page chrome above the widget (header and any notes). The widget fills the rest of the viewport. */
  topOffset?: number;
}

export function DemoWidget({ demo, onBack, onRefresh, topOffset = 65 }: DemoWidgetProps) {
  const [data, setData] = useState<Demo>(demo);
  const [reduced] = useState<boolean>(prefersReducedMotion);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [dragging, setDragging] = useState(false);
  const refreshed = useRef(false);

  useEffect(() => { setData(demo); }, [demo]);

  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [dragging]);

  const scenes: DemoScene[] = useMemo(
    () => (data.scenes && data.scenes.length > 0
      ? data.scenes
      : [{ id: 'default', name: 'Scene', aspect: '4:5' as const, before: data.before, themes: data.themes, previewThemeId: data.previewThemeId }]),
    [data],
  );
  const [sceneId, setSceneId] = useState<string>(() => (demo.scenes && demo.scenes.length > 0 ? demo.scenes[0].id : 'default'));
  const sceneIndex = Math.max(0, scenes.findIndex((s) => s.id === sceneId));
  const scene = scenes[sceneIndex];
  const sceneThemes = scene.themes;
  const sceneBefore = scene.before;
  const aspect = scene.aspect === '4:3' ? '4 / 3' : '4 / 5';
  const aspectRatio = scene.aspect === '4:3' ? 4 / 3 : 4 / 5;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const themeIds = useMemo(() => sceneThemes.map((t) => t.id), [sceneThemes]);
  const optsRef = useRef({ reducedMotion: reduced, themeIds });
  optsRef.current = { reducedMotion: reduced, themeIds };
  const [state, dispatch] = useReducer(
    (s: State, e: Event) => reduce(s, e, optsRef.current),
    undefined,
    initialState,
  );

  const theme = sceneThemes.find((t) => t.id === state.themeId) ?? null;
  const themeUrl = theme?.url;

  const selectScene = useCallback((id: string) => {
    if (id === sceneId) return;
    setSceneId(id);
    dispatch({ type: 'reset' });
  }, [sceneId]);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % scenes.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + scenes.length) % scenes.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = scenes.length - 1;
    if (next < 0) return;
    e.preventDefault();
    selectScene(scenes[next].id);
    tabRefs.current[next]?.focus();
  };

  // Preload and decode all scenes' images on mount (swatches are non-blocking).
  useEffect(() => {
    const all = scenes.flatMap((s) => [s.before.url, ...s.themes.map((t) => t.url)]);
    const swatches = scenes.flatMap((s) => s.themes.map((t) => t.swatch?.url).filter((u): u is string => !!u));
    const handles = Object.values(data.brand?.handleImages ?? {}).map((h) => h?.url).filter((u): u is string => !!u);
    handles.forEach((u) => { decodeImage(u).catch(() => {}); });
    all.forEach((u) => { decodeImage(u).catch(() => {}); });
    swatches.forEach((u) => { decodeImage(u).catch(() => {}); });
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

  const brand = data.brand;
  const b = !!brand;
  const handle: DemoSliderHandle = theme?.sliderHandle ?? brand?.sliderHandle ?? 'default';
  const elf = handle === 'elf';
  const pumpkin = handle === 'pumpkin';
  const custom = elf || pumpkin;
  const transforming = state.phase === 'transforming';
  const revealed = state.phase === 'revealed' && theme;
  const chip = 'brand-chip rounded-full px-3 py-1 text-xs font-semibold';
  const btnClass = b ? 'brand-btn' : 'btn-pill';
  const wordmark = brand?.wordmark ?? data.title;
  const wordmarkFont = brand ? (brand.font === 'script' ? 'brand-script' : 'brand-serif') : 'font-bold';
  const rootStyle: Record<string, string> = { '--demo-offset': `${topOffset}px` };
  Object.assign(rootStyle, brandVars(brand ? brand.colors : ACE_COLORS));
  if (brand) Object.assign(rootStyle, { backgroundColor: 'var(--brand-bg)' });
  rootStyle.color = 'var(--brand-text)';

  const stageContent = (
    <>
      <img
        src={sceneBefore.url}
        alt={sceneBefore.alt}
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
            onPointerDown={() => setDragging(true)}
            className={custom
              ? 'demo-range-elf absolute bottom-1 z-20 h-11 cursor-ew-resize'
              : 'absolute bottom-1 left-2 right-2 h-11 w-[calc(100%-1rem)] cursor-ew-resize'}
            style={custom
              ? { left: -22, width: 'calc(100% + 44px)' }
              : { accentColor: 'var(--brand-primary)' }}
          />
          {custom && (
            <div
              aria-hidden="true"
              data-testid="demo-track"
              className="pointer-events-none absolute z-[5] rounded-full"
              style={{
                left: 0,
                right: 0,
                bottom: 24,
                height: 4,
                background: `linear-gradient(to right, var(--brand-primary) ${state.slider}%, rgba(255,255,255,0.9) ${state.slider}%)`,
                boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
              }}
            />
          )}
          {elf && <Elf percent={state.slider} dragging={dragging} imageUrl={brand?.handleImages?.elf?.url} />}
          {pumpkin && <Pumpkin percent={state.slider} dragging={dragging} imageUrl={brand?.handleImages?.pumpkin?.url} />}
          <div
            aria-hidden="true"
            className="demo-side demo-side-left"
            style={{ left: 0, width: `${state.slider}%` }}
          >
            <span className="demo-side-chip brand-chip">{theme.name}</span>
          </div>
          <div
            aria-hidden="true"
            className="demo-side demo-side-right"
            style={{ right: 0, width: `${100 - state.slider}%` }}
          >
            <span className="demo-side-chip brand-chip">Before</span>
          </div>
        </>
      )}
      {!revealed && (
        <span className={`absolute left-2 top-2 ${chip}`}>
          {transforming && theme ? theme.name : 'Before'}
        </span>
      )}
      {state.phase === 'before' && (
        <span className={`absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap ${chip}`}>
          Choose a designer theme
        </span>
      )}
      {transforming && !reduced && (
        <div
          role="status"
          className="demo-shimmer absolute inset-0 flex flex-col items-center justify-center gap-3 text-center backdrop-blur-sm"
          style={{ background: 'color-mix(in srgb, var(--brand-bg) 78%, transparent)', color: 'var(--brand-text)' }}
        >
          <span className="demo-sparkle"><Sparkle size={40} /></span>
          <p className={`text-lg ${b ? 'brand-serif' : 'font-semibold'}`}>Designing your tree…</p>
          {slow && (
            <>
              <p className="text-sm">Taking longer than usual.</p>
              <button type="button" className={btnClass} onClick={() => setAttempt((n) => n + 1)}>Retry</button>
            </>
          )}
        </div>
      )}
    </>
  );

  return (
    <section className="demo-root w-full max-w-full" aria-label="Demo" style={rootStyle}>
      {/* Narrow screens: slim top bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 px-3 lg:hidden">
        <button type="button" className={`${btnClass} !min-h-[44px] !px-4 text-sm`} onClick={onBack}>
          ← Back to proposal
        </button>
        <span className={`${wordmarkFont} truncate text-lg`} style={{ color: 'var(--brand-primary)' }}>{wordmark}</span>
      </div>

      {/* Phone (framed on wide screens, full width on narrow) */}
      <div className="demo-phone">
        <span aria-hidden="true" className="demo-phone-btn" style={{ left: -3, top: '17%', height: '5%' }} />
        <span aria-hidden="true" className="demo-phone-btn" style={{ left: -3, top: '25%', height: '9%' }} />
        <span aria-hidden="true" className="demo-phone-btn" style={{ right: -3, top: '29%', height: '14%' }} />
        <div className="demo-phone-screen">
          <span aria-hidden="true" className="demo-phone-notch" />
          <StatusBar />
          <div
            className="flex h-10 shrink-0 items-center justify-center gap-1 text-xl leading-none"
            style={{ background: 'var(--brand-accent)', color: 'var(--brand-primary-text)' }}
          >
            <span className={wordmarkFont}>{wordmark}</span>
            {b && <Sparkle size={14} />}
          </div>

          {scenes.length > 1 && (
            <div className="shrink-0 px-3 pb-1 pt-2">
              <p id="demo-scene-label" className="pb-1 text-[11px] font-bold">Choose what to decorate</p>
              <div role="tablist" aria-labelledby="demo-scene-label" className="flex gap-1.5" data-testid="demo-scenes">
                {scenes.map((s, i) => {
                  const selected = s.id === scene.id;
                  return (
                    <button
                      key={s.id}
                      ref={(el) => { tabRefs.current[i] = el; }}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      disabled={transforming}
                      onClick={() => selectScene(s.id)}
                      onKeyDown={(e) => onTabKey(e, i)}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold"
                      style={selected
                        ? { background: 'var(--brand-primary)', color: 'var(--brand-primary-text)', border: '2px solid var(--brand-primary)' }
                        : { background: '#fff', color: '#1A1A1A', border: '2px solid rgba(0,0,0,0.12)' }}
                    >
                      <SceneIcon aspect={s.aspect} index={i} />
                      <span className="truncate">{s.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stage: fills the remaining height at the largest size that fits the scene's aspect */}
          <div className="flex min-h-0 flex-1 items-center justify-center p-2" style={{ containerType: 'size' }}>
            <div
              className="relative overflow-hidden rounded-2xl bg-black/10"
              style={{ width: `min(100cqw, ${(100 * aspectRatio).toFixed(2)}cqh)`, aspectRatio: aspect, boxShadow: '0 6px 18px rgba(0,0,0,0.22)' }}
              data-testid="demo-stage"
            >
              {stageContent}
            </div>
          </div>

          {failed && (
            <p role="alert" className="shrink-0 px-3 text-center text-xs font-semibold" style={{ color: 'var(--brand-primary)' }}>
              Refresh to reload the images.
            </p>
          )}

          <div className="flex shrink-0 items-baseline justify-between gap-2 px-4 pb-1 text-[11px]" style={{ color: 'var(--brand-muted)' }}>
            <span className="font-bold" style={{ color: 'var(--brand-text)' }}>Choose your style</span>
            <span>Example transformation</span>
          </div>
          <div
            className="flex shrink-0 snap-x snap-mandatory gap-2 overflow-x-auto px-3 pb-2 pt-1"
            style={{ scrollbarWidth: 'none' }}
            data-testid="demo-swatches"
          >
            {sceneThemes.map((t) => {
              const selected = state.themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={transforming}
                  onClick={() => dispatch({ type: 'select', themeId: t.id })}
                  className="brand-tile relative flex min-h-[44px] w-[84px] shrink-0 snap-start flex-col items-center gap-1 rounded-2xl p-1.5 text-[11px] font-semibold leading-tight"
                >
                  <Swatch theme={t} onError={handleImageError} sizeClass="h-[60px] w-[60px]" />
                  <span className="line-clamp-2 h-[26px] text-center">{t.name}</span>
                  {selected && (
                    <svg aria-hidden="true" className="absolute right-1 top-1 rounded-full" width="20" height="20" viewBox="0 0 20 20" style={{ background: 'var(--brand-accent)' }}>
                      <path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          <div className="shrink-0 px-3 pb-2">
            <button type="button" className={`${btnClass} w-full`} disabled={transforming} onClick={() => dispatch({ type: 'reset' })}>
              Start over
            </button>
          </div>
          <span aria-hidden="true" className="mx-auto mb-1.5 hidden h-1 w-24 shrink-0 rounded-full lg:block" style={{ background: 'var(--brand-text)', opacity: 0.35 }} />
          <span aria-hidden="true" className="demo-phone-glare" />
        </div>
      </div>

      {/* Wide screens: information beside the phone */}
      <div className="hidden w-[340px] shrink-0 flex-col gap-3 lg:flex" data-testid="demo-side">
        <h2 className={`${wordmarkFont} text-4xl leading-tight`} style={{ color: 'var(--brand-primary)' }}>
          {wordmark}
          {b && <Sparkle className="-mt-4 ml-1 inline-block align-top" size={24} />}
        </h2>
        {brand && <p className="brand-serif text-xl leading-snug">{brand.tagline}</p>}
        {brand?.subTagline && <p className="brand-serif text-base leading-snug" style={{ color: 'var(--brand-muted)' }}>{brand.subTagline}</p>}
        {brand?.stripes && (
          <div
            aria-hidden="true"
            className="h-2 w-full rounded-full"
            style={{ background: 'repeating-linear-gradient(45deg, var(--brand-primary) 0 8px, var(--brand-surface) 8px 16px)' }}
          />
        )}
        {brand && <p className="brand-serif text-sm leading-snug">{brand.howItWorks}</p>}
        <p className="text-sm font-semibold" style={{ color: 'var(--brand-muted)' }}>
          Example transformation. Try each style on the phone.
        </p>
        <div>
          <button type="button" className={btnClass} onClick={onBack}>Back to proposal</button>
        </div>
      </div>
    </section>
  );
}
