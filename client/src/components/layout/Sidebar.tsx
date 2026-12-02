import { useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3, CalendarDays, CheckSquare, FileText, LayoutDashboard,
  LogOut, Plus, Settings, Users, UsersRound, X,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Avatar } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { ROLE_META } from '@/lib/constants';
import { cn } from '@/lib/cn';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  managerOnly?: boolean;
}

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Pilotage',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/taches', label: 'Tâches', icon: CheckSquare },
      { to: '/clients', label: 'Clients', icon: UsersRound },
      { to: '/planning', label: 'Planning', icon: CalendarDays },
    ],
  },
  {
    label: 'Analyse',
    items: [
      { to: '/devis', label: 'Devis', icon: FileText, managerOnly: true },
      { to: '/rapports', label: 'Rapports', icon: BarChart3, managerOnly: true },
    ],
  },
  {
    label: 'Organisation',
    items: [
      { to: '/equipe', label: 'Équipe', icon: Users, managerOnly: true },
      { to: '/parametres', label: 'Paramètres', icon: Settings },
    ],
  },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout, canManage } = useAuth();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const hiddenOnMobile = !open && !isDesktop;

  useEffect(() => {
    if (open && !isDesktop) closeButtonRef.current?.focus();
  }, [open, isDesktop]);

  return (
    <>
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-[var(--z-overlay)] bg-navy-950/50 lg:hidden"
          onClick={onClose}
          aria-label="Fermer le menu"
        />
      ) : null}
      <aside
        id="navigation-principale"
        className={cn(
          'no-print fixed inset-y-0 left-0 z-[var(--z-sidebar)] flex w-sidebar flex-col overflow-hidden bg-navy-950 text-white transition-transform duration-200 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Navigation principale"
        aria-hidden={hiddenOnMobile || undefined}
        aria-modal={isDesktop ? undefined : true}
        inert={hiddenOnMobile || undefined}
        role={isDesktop ? undefined : 'dialog'}
      >
        <div className="flex h-topbar shrink-0 items-center justify-between px-5">
          <button type="button" onClick={() => { navigate('/'); onClose(); }} className="text-left">
            <Logo dark />
          </button>
          <button ref={closeButtonRef} type="button" onClick={onClose} className="rounded-md p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Fermer le menu">
            <X size={18} />
          </button>
        </div>

        <div className="px-4 pb-1 pt-2">
          <Link
            to={canManage ? '/taches?new=1' : '/taches'}
            onClick={onClose}
            className="flex items-center justify-center gap-2 rounded-lg bg-gold-500 px-3 py-2.5 text-[12.5px] font-bold text-navy-950 transition-colors hover:bg-gold-400"
          >
            <Plus size={15} strokeWidth={2.6} />
            {canManage ? 'Nouvelle tâche' : 'Mes tâches'}
          </Link>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-4 pb-4">
          {GROUPS.map((group) => {
            const items = group.items.filter((item) => !item.managerOnly || canManage);
            if (!items.length) return null;
            return (
              <div key={group.label}>
                <p className="nav-group-label">{group.label}</p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) => cn('nav-link', isActive && 'active')}
                    >
                      <item.icon size={17} strokeWidth={1.9} className="shrink-0 text-white/55 transition-colors" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <Avatar name={user?.name} color={user?.avatar_color || '#C9A227'} size="sm" className="ring-1 ring-white/20" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[10px] text-white/45">{user ? ROLE_META[user.role].label : ''}</p>
            </div>
            <button
              type="button"
              onClick={() => { logout(); navigate('/login'); }}
              className="rounded-md p-1.5 text-white/45 transition-colors hover:bg-white/10 hover:text-gold-300"
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
