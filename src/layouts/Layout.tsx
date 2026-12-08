import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, FileText, FolderKanban, Users,
  Receipt, Mail, Megaphone, Settings, LogOut, Menu, CalendarClock, FileSignature, Presentation
} from 'lucide-react';
import { isTeamMember } from '../utils/teamAccess';

// Gigs, Equipment, and Crew are intentionally hidden here: they are event-era
// surfaces that no longer fit the app-development focus. Their pages, routes
// (/gigs, /equipment, /crew in App.tsx), and underlying data are preserved —
// only the sidebar entries are removed. Nav is ordered to the app-dev
// lifecycle: Dashboard → Leads → Clients → Projects → Invoices → Campaigns → Subscribers → Settings.
const navigation = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Leads', path: '/quotes', icon: FileText },
  { name: 'Calls', path: '/availability', icon: CalendarClock },
  { name: 'NDAs', path: '/ndas', icon: FileSignature },
  { name: 'Clients', path: '/clients', icon: Users },
  { name: 'Projects', path: '/projects', icon: FolderKanban },
  { name: 'Invoices', path: '/invoices', icon: Receipt },
  { name: 'Campaigns', path: '/campaigns', icon: Megaphone },
  { name: 'Subscribers', path: '/subscribers', icon: Mail },
  { name: 'Settings', path: '/settings', icon: Settings },
];

interface LayoutProps {
  children: React.ReactNode;
  user: any;
  signOut: (() => void) | undefined;
  userGroups?: string[];
}

export default function Layout({ children, user, signOut, userGroups }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const items = isTeamMember(userGroups)
    ? [
        ...navigation.slice(0, -1),
        { name: 'Client demos', path: '/demos', icon: Presentation },
        navigation[navigation.length - 1],
      ]
    : navigation;

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-ace-card border-r border-ace-border
        transform transition-transform duration-300 lg:translate-x-0 lg:static
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="h-full flex flex-col">
          <div className="p-6 border-b border-ace-border">
            <h1 className="text-xl font-bold bg-gradient-to-r from-ace-cyan via-ace-purple to-ace-magenta bg-clip-text text-transparent">
              ACE Admin
            </h1>
            <p className="text-xs text-ace-muted mt-1">Atlanta Creative Exchange</p>
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-ace-purple/15 text-white'
                      : 'text-ace-muted hover:text-white hover:bg-white/5'
                  }`
                }
              >
                <item.icon size={18} />
                {item.name}
              </NavLink>
            ))}
          </nav>

          <div className="p-4 border-t border-ace-border">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-ace-purple/30 flex items-center justify-center text-sm font-bold">
                {user?.signInDetails?.loginId?.charAt(0)?.toUpperCase() || 'A'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.signInDetails?.loginId || 'Admin'}</p>
              </div>
              <button onClick={signOut} className="text-ace-muted hover:text-white transition-colors">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 bg-[#0e0e0e]/95 backdrop-blur-md border-b border-ace-border lg:hidden">
          <div className="flex items-center justify-between p-4">
            <button onClick={() => setSidebarOpen(true)} className="text-white">
              <Menu size={24} />
            </button>
            <h1 className="text-sm font-bold bg-gradient-to-r from-ace-cyan to-ace-purple bg-clip-text text-transparent">
              ACE Admin
            </h1>
            <div className="w-6" />
          </div>
        </header>

        <main className="p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
