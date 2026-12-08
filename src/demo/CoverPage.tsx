import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CalendarDays, Check, Lock, ShieldCheck } from 'lucide-react';
import type { Demo, DemoBrand, DemoCoverTier } from '../utils/demoApi';

interface CoverPageProps {
  demo: Demo;
  onOpenDemo: () => void;
}

/** Fades and slides content up when it scrolls into view. Visible immediately if motion is reduced. */
function Reveal({ children, className = '', as: Tag = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!el || reduce || typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setShown(true);
        io.disconnect();
      }
    }, { threshold: 0.08 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} className={`cv-reveal ${shown ? 'cv-in' : ''} ${className}`}>
      {children}
    </Tag>
  );
}

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** CSS custom properties for the branded tile, or null when brand is missing or any color is not #RRGGBB. */
function tileBrandVars(brand: DemoBrand | undefined): CSSProperties | null {
  if (!brand || !brand.colors || typeof brand.wordmark !== 'string' || !brand.wordmark) return null;
  const c = brand.colors;
  const pick = [c.background, c.text, c.muted, c.primary, c.accent, c.gold];
  if (!pick.every((v) => typeof v === 'string' && HEX.test(v))) return null;
  return {
    '--bt-bg': c.background,
    '--bt-text': c.text,
    '--bt-muted': c.muted,
    '--bt-primary': c.primary,
    '--bt-accent': c.accent,
    '--bt-gold': c.gold,
  } as CSSProperties;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-bold uppercase tracking-[0.2em] text-ace-cyan">{children}</p>;
}

function ColorDots() {
  return (
    <div className="flex gap-2" aria-hidden="true">
      <span className="w-3 h-3 rounded-full bg-ace-cyan" />
      <span className="w-3 h-3 rounded-full bg-ace-purple" />
      <span className="w-3 h-3 rounded-full bg-ace-magenta" />
    </div>
  );
}

function PackageCard({ tier }: { tier: DemoCoverTier }) {
  const featured = !!tier.recommended;
  return (
    <div className={`cv-package ${featured ? 'cv-featured order-first lg:order-none' : ''}`}>
      {featured && (
        <span className="absolute -top-3 left-6 cv-grad-bg text-white text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
          Recommended
        </span>
      )}
      <h4 className="text-xl font-extrabold break-words">{tier.name}</h4>
      <p className="text-sm text-ace-muted mt-0.5">{tier.tagline}</p>
      <p className="text-4xl font-extrabold tracking-tight mt-4 break-words">{tier.price}</p>
      <p className="text-sm text-gray-400 mt-1">{tier.priceNote}</p>
      <ul className="mt-5 pt-5 border-t border-white/10 space-y-2.5 flex-1">
        {tier.includes.map((item, i) => (
          <li key={i} className="flex gap-2.5 text-sm text-gray-200 leading-snug">
            <Check size={16} className="text-ace-cyan shrink-0 mt-0.5" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm italic text-gray-300">{tier.bestFor}</p>
    </div>
  );
}

export function CoverPage({ demo, onOpenDemo }: CoverPageProps) {
  const cover = demo.cover;

  if (!cover) {
    return (
      <div className="max-w-[1100px] mx-auto px-5 py-10 space-y-6">
        <h1 className="text-3xl md:text-5xl font-extrabold break-words">{demo.title}</h1>
        <p className="text-gray-300">{demo.summary}</p>
        <button type="button" className="btn-pill hover:opacity-90" onClick={onOpenDemo}>
          Open the demo
        </button>
      </div>
    );
  }

  const brandVars = tileBrandVars(demo.brand);
  const inv = cover.investment;
  const mailto = `mailto:${demo.contact.email}?subject=${encodeURIComponent(inv.cta.subject)}`;

  return (
    <div className="max-w-[1100px] mx-auto px-5 sm:px-8 pt-4 md:pt-5 pb-16 overflow-x-hidden">
      {/* 1. Brand bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2.5 font-extrabold text-lg tracking-tight min-w-0">
          <span className="w-3 h-3 rounded-full cv-grad-bg shrink-0" aria-hidden="true" />
          <span className="break-words">{cover.mark}</span>
        </span>
        <span className="inline-flex items-center gap-3.5">
          <span className="text-[11px] uppercase tracking-[0.16em] text-gray-400">A demo presented by</span>
          <a
            href="https://atlantacreativeexchange.com"
            target="_blank"
            rel="noopener"
            className="inline-flex rounded-lg hover:opacity-90 transition-opacity"
          >
            <img src="/brand/ace-logo.png" alt="Atlanta Creative Exchange" className="h-12 w-auto rounded-lg block" />
          </a>
        </span>
      </header>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-1.5 badge bg-ace-magenta/20 text-pink-300">
          <Lock size={12} aria-hidden="true" /> Confidential
        </span>
        <span className="text-sm text-gray-300">
          Prepared for {demo.preparedFor} by Atlanta Creative Exchange LC
        </span>
      </div>

      {/* 2. Hero */}
      <Reveal className="cv-hero mt-8 md:mt-10">
        <h1 className="cv-h1 text-[2.5rem] sm:text-6xl md:text-7xl font-extrabold leading-[1.02] tracking-tight break-words">
          {cover.headline}
          {cover.headlineAccent && (
            <>
              {' '}
              <span className="cv-grad-text">{cover.headlineAccent}</span>
            </>
          )}
        </h1>
        <p className="cv-lede mt-5 max-w-[640px] text-lg md:text-xl text-gray-300 leading-relaxed">{cover.lede}</p>
      </Reveal>

      {/* 3. Demo tile */}
      <Reveal className="cv-tile-wrap mt-8">
        {brandVars && demo.brand ? (
          <button type="button" className="cv-btile" style={brandVars} onClick={onOpenDemo}>
            <span className="cv-btile-stripe" aria-hidden="true" />
            <span className="cv-btile-brand">
              <span className="cv-btile-head flex items-center gap-2">
                <span className="cv-btile-word brand-script text-3xl md:text-[2rem] break-words" style={{ color: 'var(--bt-primary)' }}>
                  {demo.brand.wordmark}
                </span>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                  <path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z" fill="var(--bt-gold)" />
                </svg>
              </span>
              {demo.brand.subTagline && (
                <span className="block mt-1 text-sm" style={{ color: 'var(--bt-muted)' }}>{demo.brand.subTagline}</span>
              )}
            </span>
            <span className="cv-btile-body">
              <span className="block text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--bt-muted)' }}>{cover.tile.label}</span>
              <span className="block text-2xl font-extrabold mt-1 tracking-tight">{cover.tile.title}</span>
              <span className="block mt-1.5 max-w-[640px] leading-snug text-sm md:text-[0.95rem]" style={{ color: 'var(--bt-muted)' }}>{cover.tile.description}</span>
            </span>
            <span className="cv-btile-act">
              <span className="flex gap-2" aria-hidden="true">
                <span className="w-3 h-3 rounded-full" style={{ background: 'var(--bt-primary)' }} />
                <span className="w-3 h-3 rounded-full" style={{ background: 'var(--bt-accent)' }} />
                <span className="w-3 h-3 rounded-full" style={{ background: 'var(--bt-gold)' }} />
              </span>
              <span className="cv-candy-pill">Open the demo</span>
            </span>
          </button>
        ) : (
          <button type="button" className="cv-tile hover:opacity-95" onClick={onOpenDemo}>
            <span className="text-xs uppercase tracking-[0.2em] text-ace-cyan">{cover.tile.label}</span>
            <span className="block text-2xl md:text-3xl font-extrabold mt-2 tracking-tight">{cover.tile.title}</span>
            <span className="block text-gray-300 mt-2 max-w-[640px] leading-relaxed">{cover.tile.description}</span>
            <span className="flex flex-wrap items-center justify-between gap-4 mt-6">
              <ColorDots />
              <span className="btn-pill">Open the demo</span>
            </span>
          </button>
        )}
        <p className="mt-4 text-sm text-gray-400 max-w-[760px] leading-relaxed">{cover.note}</p>
      </Reveal>

      {/* 4. Value */}
      <Reveal as="section" className="mt-20 cv-panel p-6 sm:p-10">
        <Eyebrow>{cover.value.eyebrow}</Eyebrow>
        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-2 break-words">{cover.value.heading}</h2>
        <p className="mt-3 text-gray-300 max-w-[720px] leading-relaxed">{cover.value.text}</p>
        {cover.value.stats.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {cover.value.stats.map((s, i) => (
              <div key={i} className="rounded-2xl bg-[#1e1e1e] border border-white/10 p-5">
                <p className="text-5xl font-extrabold tracking-tight cv-grad-text break-words">{s.value}</p>
                <p className="mt-2 text-sm text-gray-300 leading-snug">{s.label}</p>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-gray-400">{cover.value.source}</p>
        {cover.value.steps.length > 0 && (
          <ol className="cv-steps mt-10 list-none">
            {cover.value.steps.map((s, i) => (
              <li key={i} className="cv-step">
                <span className="cv-step-num" aria-hidden="true">{i + 1}</span>
                <h3 className="font-bold text-lg">{s.title}</h3>
                <p className="text-sm text-gray-300 mt-1 leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        )}
      </Reveal>

      {/* 5. Investment */}
      <section className="mt-20" aria-labelledby="cv-invest">
        <Reveal>
          <Eyebrow>{inv.eyebrow}</Eyebrow>
          <h2 id="cv-invest" className="text-3xl md:text-4xl font-extrabold tracking-tight mt-2 break-words">{inv.heading}</h2>
          <p className="mt-3 text-gray-300 max-w-[720px] leading-relaxed">{inv.intro}</p>
          <div className="mt-6 rounded-2xl border border-ace-cyan/30 bg-ace-cyan/5 px-5 py-4 flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-ace-cyan">{inv.freeDemo.label}</span>
            <span className="text-2xl font-extrabold">{inv.freeDemo.price}</span>
            <span className="text-sm text-gray-300">{inv.freeDemo.text}</span>
          </div>
          <p className="mt-5 text-gray-200 max-w-[720px] leading-relaxed">{inv.lead}</p>
        </Reveal>

        {/* 6. Package groups */}
        {inv.groups.map((g, gi) => (
          <Reveal key={gi} className="mt-12">
            <h3 className="text-2xl font-extrabold tracking-tight">{g.name}</h3>
            <p className="mt-1 text-gray-300 max-w-[720px]">{g.intro}</p>
            {g.note && <p className="mt-2 text-sm text-amber-300">{g.note}</p>}
            <div className="mt-8 grid gap-6 lg:grid-cols-3 items-stretch">
              {g.tiers.map((t, ti) => (
                <PackageCard key={ti} tier={t} />
              ))}
            </div>
          </Reveal>
        ))}

        {/* 6a. What you own */}
        {inv.ownership && inv.ownership.items.length > 0 && (
          <Reveal as="section" className="mt-14">
            <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight break-words" data-testid="cv-ownership">{inv.ownership.heading}</h3>
            <p className="mt-2 text-gray-300 max-w-[720px] leading-relaxed">{inv.ownership.intro}</p>
            <ul className="mt-6 grid gap-4 grid-cols-1 md:grid-cols-2 list-none p-0">
              {inv.ownership.items.map((it, i) => (
                <li key={i} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 min-w-0">
                  <ShieldCheck size={22} className="text-ace-cyan shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-bold break-words">{it.title}</p>
                    <p className="text-sm text-gray-300 mt-1 leading-relaxed break-words">{it.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        )}

        {/* 7. Ongoing */}
        <Reveal className="mt-12">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4" data-testid="cv-ongoing">
            <p className="font-bold">{inv.ongoing.title || 'Ongoing'}</p>
            <p className="text-sm text-gray-300 mt-1 leading-relaxed">{inv.ongoing.text}</p>
            {inv.ongoing.points && inv.ongoing.points.length > 0 && (
              <ul className="mt-3 space-y-2 list-none p-0">
                {inv.ongoing.points.map((p, i) => (
                  <li key={i} className="flex gap-2.5 text-sm text-gray-200 leading-snug">
                    <Check size={16} className="text-ace-cyan shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="min-w-0 break-words">{p}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>

        {/* 7a. Costs not included */}
        {inv.costs && inv.costs.rows.length > 0 && (
          <Reveal as="section" className="mt-12">
            <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight break-words" data-testid="cv-costs">{inv.costs.heading}</h3>
            <p className="mt-2 text-gray-300 max-w-[720px] leading-relaxed">{inv.costs.intro}</p>
            <table className="hidden md:table w-full mt-6 text-left text-sm border-collapse" data-testid="cv-costs-table">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-gray-400">
                  <th className="py-3 pr-4 font-bold border-b border-white/10">Cost</th>
                  <th className="py-3 pr-4 font-bold border-b border-white/10">Rough estimate</th>
                  <th className="py-3 font-bold border-b border-white/10">Notes</th>
                </tr>
              </thead>
              <tbody>
                {inv.costs.rows.map((r, i) => (
                  <tr key={i} className="align-top">
                    <td className="py-3 pr-4 font-bold border-b border-white/5">{r.item}</td>
                    <td className="py-3 pr-4 text-gray-200 border-b border-white/5">{r.estimate}</td>
                    <td className="py-3 text-gray-300 border-b border-white/5">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="md:hidden mt-6 grid gap-3" data-testid="cv-costs-cards">
              {inv.costs.rows.map((r, i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="font-bold break-words">{r.item}</p>
                  <p className="text-sm text-gray-200 mt-1 break-words">{r.estimate}</p>
                  {r.note && <p className="text-sm text-gray-400 mt-1 break-words">{r.note}</p>}
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-gray-400 leading-relaxed max-w-[760px]">{inv.costs.note}</p>
          </Reveal>
        )}

        {/* 8. Why */}
        <Reveal className="mt-14">
          <h3 className="text-2xl font-extrabold tracking-tight">{inv.why.heading}</h3>
          <p className="mt-2 text-gray-300 max-w-[720px] leading-relaxed">{inv.why.text}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {inv.why.points.map((p, i) => (
              <div key={i} className="pl-4 border-l-2 border-ace-purple">
                <p className="font-bold">{p.title}</p>
                <p className="text-sm text-gray-300 mt-1 leading-relaxed">{p.text}</p>
              </div>
            ))}
          </div>
        </Reveal>

        {/* 9. Next step */}
        <Reveal className="mt-14">
          <div
            className="rounded-3xl p-6 sm:p-10"
            style={{
              background:
                'linear-gradient(#161616,#161616) padding-box, linear-gradient(135deg,#00b4d8,#7b2ff7,#e91e8c) border-box',
              border: '2px solid transparent',
            }}
          >
            <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight">{inv.nextStep.title || 'Next step'}</h3>
            <p className="mt-3 text-gray-200 max-w-[720px] leading-relaxed">{inv.nextStep.text}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={mailto} className="btn-pill hover:opacity-90">{inv.cta.label}</a>
              <button type="button" className="btn-pill hover:opacity-90" onClick={onOpenDemo}>Open the demo</button>
            </div>
          </div>
        </Reveal>

        {/* 9a. Timeline and payments */}
        {inv.timeline && (
          <Reveal as="section" className="mt-14">
            <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight break-words">{inv.timeline.heading}</h3>
            <p className="mt-2 text-gray-300 max-w-[720px] leading-relaxed">{inv.timeline.intro}</p>
            <div className="mt-5 inline-flex max-w-full items-start gap-2.5 rounded-2xl border border-ace-cyan/30 bg-ace-cyan/5 px-4 py-3">
              <CalendarDays size={18} className="text-ace-cyan shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-sm font-semibold text-gray-100 break-words min-w-0">{inv.timeline.startNote}</span>
            </div>

            <ol className="cv-tl mt-8" data-testid="cv-timeline">
              {inv.timeline.path.map((s, i) => (
                <li key={i} className="cv-tl-item">
                  <span className="cv-tl-dot" aria-hidden="true" />
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 md:pt-1 break-words">{s.when}</p>
                  <div className="mt-1 md:mt-0 min-w-0">
                    <p className="text-gray-100 leading-snug break-words">{s.what}</p>
                    <span className={`cv-tl-pill mt-2 ${/^nothing due$/i.test(s.due.trim()) ? 'cv-tl-none' : ''}`}>
                      <span className="break-words min-w-0">{s.due}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ol>

            {inv.timeline.durations.length > 0 && (
              <>
                <table className="hidden md:table w-full mt-10 text-left text-sm border-collapse" data-testid="cv-durations-table">
                  <thead>
                    <tr className="text-xs uppercase tracking-wider text-gray-400">
                      <th className="py-3 pr-4 font-bold border-b border-white/10">Package</th>
                      <th className="py-3 pr-4 font-bold border-b border-white/10">Build time</th>
                      <th className="py-3 font-bold border-b border-white/10">Payments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.timeline.durations.map((d, i) => (
                      <tr key={i} className="align-top">
                        <td className="py-3 pr-4 font-bold border-b border-white/5">{d.name}</td>
                        <td className="py-3 pr-4 text-gray-200 border-b border-white/5">{d.duration}</td>
                        <td className="py-3 text-gray-300 border-b border-white/5">{d.payments}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="md:hidden mt-8 grid gap-3" data-testid="cv-durations-cards">
                  {inv.timeline.durations.map((d, i) => (
                    <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <p className="font-bold break-words">{d.name}</p>
                      <p className="text-sm text-gray-200 mt-1 break-words">{d.duration}</p>
                      <p className="text-sm text-gray-400 mt-1 break-words">{d.payments}</p>
                    </div>
                  ))}
                </div>
              </>
            )}

            <p className="mt-5 text-xs text-gray-400 leading-relaxed max-w-[760px]">{inv.timeline.note}</p>
          </Reveal>
        )}

        {/* 10. Terms and contact */}
        <Reveal className="mt-10">
          {inv.terms.map((t, i) => (
            <p key={i} className="text-sm text-gray-400 leading-relaxed mb-3">{t}</p>
          ))}
          <p className="mt-6 text-sm text-gray-300">
            {demo.contact.name}, {demo.contact.company}{' · '}
            <a href={`mailto:${demo.contact.email}`} className="text-ace-cyan underline break-all inline-flex items-center min-h-[44px]">
              {demo.contact.email}
            </a>
          </p>
        </Reveal>
      </section>
    </div>
  );
}
