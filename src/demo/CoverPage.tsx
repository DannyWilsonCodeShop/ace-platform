import { Lock } from 'lucide-react';
import type { Demo } from '../utils/demoApi';

interface CoverPageProps {
  demo: Demo;
  onOpenDemo: () => void;
}

export function CoverPage({ demo, onOpenDemo }: CoverPageProps) {
  const previewTheme = demo.themes.find((t) => t.id === demo.previewThemeId) ?? demo.themes[0];
  const sectionTitle = 'text-xl font-bold mb-4';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-10 overflow-x-hidden">
      <header className="space-y-3">
        <span className="inline-flex items-center gap-1.5 badge bg-ace-magenta/20 text-pink-300">
          <Lock size={12} aria-hidden="true" /> Confidential
        </span>
        <h1 className="text-3xl md:text-5xl font-bold break-words">{demo.title}</h1>
        <p className="text-gray-300">
          Prepared for {demo.preparedFor} by Atlanta Creative Exchange
        </p>
        <p className="text-sm text-ace-muted">{demo.date}</p>
      </header>

      <section aria-labelledby="cover-summary">
        <h2 id="cover-summary" className="sr-only">Summary</h2>
        <p className="text-lg text-gray-200">{demo.summary}</p>
      </section>

      <section aria-labelledby="cover-preview" className="space-y-4">
        <h2 id="cover-preview" className="sr-only">Preview</h2>
        <div className="grid grid-cols-2 gap-3 md:gap-6 max-w-2xl">
          <figure>
            <div className="aspect-[4/5] overflow-hidden rounded-xl bg-ace-card">
              <img src={demo.before.url} alt={demo.before.alt} className="w-full h-full object-cover" />
            </div>
            <figcaption className="mt-2 text-sm text-gray-300">Before</figcaption>
          </figure>
          {previewTheme && (
            <figure>
              <div className="aspect-[4/5] overflow-hidden rounded-xl bg-ace-card">
                <img src={previewTheme.url} alt={previewTheme.alt} className="w-full h-full object-cover" />
              </div>
              <figcaption className="mt-2 text-sm text-gray-300">{previewTheme.name}</figcaption>
            </figure>
          )}
        </div>
        <button type="button" className="btn-pill hover:opacity-90" onClick={onOpenDemo}>
          Open the demo
        </button>
      </section>

      <section aria-labelledby="cover-ask" className="card">
        <h2 id="cover-ask" className={sectionTitle}>{demo.ask.heading || 'The ask'}</h2>
        <p className="text-gray-200 mb-4">{demo.ask.text}</p>
        {demo.ask.steps.length > 0 && (
          <ol className="list-decimal pl-6 space-y-1 text-gray-200 mb-4">
            {demo.ask.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        )}
        <p className="text-gray-200">{demo.ask.outcome}</p>
      </section>

      <section aria-labelledby="cover-deliverables">
        <h2 id="cover-deliverables" className={sectionTitle}>Deliverables and investment</h2>
        <ul className="space-y-3 md:hidden">
          {demo.phases.map((p, i) => (
            <li key={i} className="card space-y-2">
              <h3 className="font-semibold">{p.name}</h3>
              <p className="text-gray-300 text-sm">{p.includes}</p>
              <p className="font-semibold text-ace-cyan">{p.price}</p>
            </li>
          ))}
        </ul>
        <table className="hidden md:table w-full text-left border-collapse">
          <thead>
            <tr className="text-sm text-ace-muted border-b border-white/10">
              <th scope="col" className="py-2 pr-4 font-semibold">Phase</th>
              <th scope="col" className="py-2 pr-4 font-semibold">What you get</th>
              <th scope="col" className="py-2 font-semibold">Investment</th>
            </tr>
          </thead>
          <tbody>
            {demo.phases.map((p, i) => (
              <tr key={i} className="border-b border-white/10 align-top">
                <th scope="row" className="py-3 pr-4 font-semibold">{p.name}</th>
                <td className="py-3 pr-4 text-gray-300">{p.includes}</td>
                <td className="py-3 font-semibold text-ace-cyan whitespace-nowrap">{p.price}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs text-ace-muted">{demo.estimateNote}</p>
        <p className="mt-1 text-xs text-ace-muted">{demo.scopeNote}</p>
      </section>

      <section aria-labelledby="cover-payment">
        <h2 id="cover-payment" className={sectionTitle}>Payment options</h2>
        <div className="space-y-4">
          {demo.paymentOptions.map((po, i) => (
            <div key={i} className="card">
              <h3 className="font-semibold mb-2">{po.phase}</h3>
              <ul className="list-disc pl-6 space-y-1 text-gray-200">
                {po.options.map((o, j) => <li key={j}>{o}</li>)}
              </ul>
              {po.note && <p className="mt-3 text-sm text-ace-muted">{po.note}</p>}
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="cover-ongoing">
        <h2 id="cover-ongoing" className={sectionTitle}>Ongoing</h2>
        <p className="text-gray-200">{demo.ongoing}</p>
      </section>

      <section aria-labelledby="cover-contact" className="card">
        <h2 id="cover-contact" className={sectionTitle}>Contact</h2>
        <p className="font-semibold">{demo.contact.name}</p>
        <p className="text-gray-300">{demo.contact.company}</p>
        <a
          href={`mailto:${demo.contact.email}`}
          className="text-ace-cyan underline break-all inline-flex items-center min-h-[44px]"
        >
          {demo.contact.email}
        </a>
      </section>
    </div>
  );
}
