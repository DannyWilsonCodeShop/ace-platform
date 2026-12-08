import type { ReactNode } from 'react';

interface ClientDemoLayoutProps {
  title?: string;
  signOut: (() => void) | undefined;
  children: ReactNode;
}

/** Minimal client shell: wordmark, project title, Sign out. No navigation menu. */
export default function ClientDemoLayout({ title, signOut, children }: ClientDemoLayoutProps) {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <header className="sticky top-0 z-50 bg-[#0e0e0e]/95 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)]">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold bg-gradient-to-r from-ace-cyan via-ace-purple to-ace-magenta bg-clip-text text-transparent truncate">
              Atlanta Creative Exchange
            </h1>
            {title && <p className="text-xs text-ace-muted truncate">{title}</p>}
          </div>
          <button
            onClick={() => signOut?.()}
            className="min-h-[44px] px-4 text-sm text-ace-muted hover:text-white transition-colors"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="overflow-x-hidden">{children}</main>
    </div>
  );
}
