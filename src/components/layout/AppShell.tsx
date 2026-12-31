import { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageSquareText,
  Moon,
  Newspaper,
  ReceiptIndianRupee,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Users,
  X,
  Grid3x3,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { DEMO_ROLES, DEMO_ROLE_LIST, canAccessRoute } from '../../domain/permissions';
import type { DemoRoleId, ModuleKey } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { cn, formatDateTime } from '../../lib/utils';
import { Badge, ToastStack } from '../ui';

interface NavItem {
  to: string;
  label: string;
  module: ModuleKey;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    db,
    activeRole,
    activeBranchId,
    sidebarCollapsed,
    globalSearch,
    toasts,
    setActiveRole,
    setActiveBranchId,
    setSidebarCollapsed,
    setGlobalSearch,
    toggleTheme,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const unreadCount = useMemo(
    () =>
      db.notifications.filter(
        (n) => !n.read && (activeBranchId === 'ALL' || n.branchId === activeBranchId)
      ).length,
    [db.notifications, activeBranchId]
  );

  const flaggedDeliveries = useMemo(
    () =>
      db.deliveries.filter(
        (d) =>
          (d.reviewStatus === 'Flagged' || d.reviewStatus === 'Pending Review') &&
          (activeBranchId === 'ALL' || d.branchId === activeBranchId)
      ).length,
    [db.deliveries, activeBranchId]
  );

  const shortageAllocs = useMemo(
    () =>
      db.allocations.filter(
        (a) =>
          a.shortageCount > 0 &&
          a.status !== 'Cancelled' &&
          (activeBranchId === 'ALL' || a.branchId === activeBranchId)
      ).length,
    [db.allocations, activeBranchId]
  );

  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: 'Overview',
      items: [
        { to: '/', label: 'Circulation Desk', module: 'dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'Core Operations',
      items: [
        { to: '/editions', label: 'Editions & Catalogue', module: 'editions', icon: Newspaper },
        { to: '/subscribers', label: 'Subscribers & Plans', module: 'subscribers', icon: Users },
        { to: '/agents', label: 'Agents & Routes', module: 'agents', icon: MapPin },
        {
          to: '/allocations',
          label: 'Daily Copy Allocation',
          module: 'allocations',
          icon: Grid3x3,
          badge: shortageAllocs || undefined,
        },
        {
          to: '/deliveries',
          label: 'Delivery & Returns',
          module: 'deliveries',
          icon: ClipboardCheck,
          badge: flaggedDeliveries || undefined,
        },
        { to: '/billing', label: 'Billing & Settlement', module: 'billing', icon: ReceiptIndianRupee },
      ],
    },
    {
      title: 'Intelligence & Tools',
      items: [
        { to: '/reports', label: 'Report Centre', module: 'reports', icon: BarChart3 },
        { to: '/communications', label: 'Communications Demo', module: 'communications', icon: MessageSquareText },
        { to: '/assistant', label: 'Local AI Assistant', module: 'assistant', icon: Bot },
      ],
    },
    {
      title: 'Administration',
      items: [
        { to: '/settings', label: 'Settings & Backup', module: 'settings', icon: Settings },
      ],
    },
  ];

  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => canAccessRoute(activeRole, i.module)),
    }))
    .filter((g) => g.items.length > 0);

  const currentBreadcrumb = useMemo(() => {
    const p = location.pathname;
    if (p === '/') return 'Circulation Desk';
    const match = navGroups.flatMap((g) => g.items).find((i) => i.to !== '/' && p.startsWith(i.to));
    return match?.label ?? 'Workspace';
  }, [location.pathname]);

  const filteredNotifs = useMemo(
    () =>
      db.notifications.filter(
        (n) => activeBranchId === 'ALL' || n.branchId === activeBranchId
      ),
    [db.notifications, activeBranchId]
  );

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)] text-newsprint-100 select-none">
      <div
        className={cn(
          'flex items-center justify-between px-3.5 h-16 border-b border-white/10 shrink-0',
          sidebarCollapsed && 'justify-center px-2'
        )}
      >
        <NavLink to="/" className="min-w-0" onClick={() => setMobileOpen(false)}>
          <BrandLogo compact={sidebarCollapsed} inverted />
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded text-ink-200 hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-5" aria-label="Main navigation">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            {!sidebarCollapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] uppercase tracking-[0.14em] font-semibold text-ink-300">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors',
                        sidebarCollapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-white/12 text-white border-l-[3px] border-press-500 pl-[7px]'
                          : 'text-ink-100/85 hover:bg-white/8 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate flex-1">{item.label}</span>}
                    {!sidebarCollapsed && item.badge ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-press-600 text-white tabular-nums">
                        {item.badge}
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom footer */}
      <div className="p-2.5 border-t border-white/10 space-y-2 shrink-0">
        {!sidebarCollapsed && (
          <div className="rounded-md bg-white/6 border border-white/10 p-2.5 text-[11px] leading-snug text-ink-200">
            <div className="flex items-center gap-1.5 text-newsprint-100 font-semibold">
              <ShieldAlert className="h-3.5 w-3.5 text-press-400" />
              Local Demo Session
            </div>
            <div className="mt-1 text-ink-200/85">
              Demo roles — not secure auth. Stored locally in browser.
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="hidden lg:flex w-full items-center justify-center gap-2 py-1.5 rounded-md text-xs text-ink-200 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!sidebarCollapsed && <span>Collapse</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 no-print z-30',
          sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
        )}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-ink-900/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[260px] max-w-[82vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)] px-3 sm:px-5 flex items-center gap-2 sm:gap-3 no-print">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-md border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Breadcrumb */}
          <div className="hidden md:flex items-center gap-1.5 text-xs shrink-0">
            <BookOpen className="h-3.5 w-3.5 text-press-600" />
            <span className="text-[var(--text-muted)]">NewsCirculate</span>
            <span className="text-[var(--text-muted)]">/</span>
            <span className="font-semibold text-[var(--text-primary)]">{currentBreadcrumb}</span>
          </div>

          {/* Global Search */}
          <div className="relative flex-1 max-w-md ml-auto md:ml-4">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search refs, editions, subscribers, agents..."
              aria-label="Global record search"
              className="w-full h-9 pl-8 pr-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-ink-500/35 focus:border-ink-500"
            />
          </div>

          {/* Branch Selector */}
          <div className="hidden sm:block shrink-0">
            <select
              value={activeBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              aria-label="Active branch depot"
              className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-ink-500/35"
            >
              <option value="ALL">All Depots (Combined)</option>
              {db.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.city}
                </option>
              ))}
            </select>
          </div>

          {/* Demo Role Switcher */}
          <div className="hidden xl:block shrink-0">
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as DemoRoleId)}
              aria-label="Demo role switcher"
              title="Demo roles — not secure authentication"
              className="h-9 rounded-md border border-ink-200 dark:border-ink-700 bg-ink-50 dark:bg-ink-800/70 px-2.5 text-xs font-semibold text-ink-700 dark:text-ink-100 focus:outline-none focus:ring-2 focus:ring-ink-500/35"
            >
              {DEMO_ROLE_LIST.map((r) => (
                <option key={r.id} value={r.id}>
                  Role: {r.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="h-9 w-9 shrink-0 rounded-md border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Toggle light/dark theme"
          >
            {db.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Notifications */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="h-9 w-9 rounded-md border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer relative"
              aria-label="Open notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-press-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-11 w-[calc(100vw-24px)] sm:w-80 surface-card rounded-lg shadow-xl border border-[var(--border-strong)] z-50 overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between bg-[var(--bg-subtle)]/50">
                  <span className="text-xs font-bold text-[var(--text-primary)]">Local Alerts</span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] font-medium text-ink-600 dark:text-ink-200 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                  {filteredNotifs.length === 0 ? (
                    <div className="p-4 text-xs text-[var(--text-muted)] text-center">No notifications.</div>
                  ) : (
                    filteredNotifs.slice(0, 12).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          navigate(n.targetRoute);
                        }}
                        className={cn(
                          'w-full text-left px-3.5 py-2.5 hover:bg-[var(--bg-subtle)]/60 cursor-pointer block',
                          !n.read && 'bg-ink-50/40 dark:bg-ink-800/30'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {n.title}
                          </span>
                          <Badge
                            tone={
                              n.severity === 'danger'
                                ? 'red'
                                : n.severity === 'warning'
                                ? 'amber'
                                : 'ink'
                            }
                          >
                            {n.severity}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                          {n.message}
                        </p>
                        <span className="text-[10px] text-[var(--text-muted)] mt-1 block">
                          {formatDateTime(n.createdAt)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Compact mobile branch & role bar */}
        <div className="flex sm:hidden items-center gap-2 px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] no-print">
          <select
            value={activeBranchId}
            onChange={(e) => setActiveBranchId(e.target.value)}
            aria-label="Mobile branch depot"
            className="flex-1 h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium"
          >
            <option value="ALL">All Depots</option>
            {db.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.city}
              </option>
            ))}
          </select>
          <select
            value={activeRole}
            onChange={(e) => setActiveRole(e.target.value as DemoRoleId)}
            aria-label="Mobile role switcher"
            className="flex-1 h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold"
          >
            {DEMO_ROLE_LIST.map((r) => (
              <option key={r.id} value={r.id}>
                {r.shortLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Route Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Subtle Footer */}
        <footer className="px-4 sm:px-6 py-3 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2 no-print">
          <span>
            <strong className="text-[var(--text-secondary)]">LEO NewsCirculate</strong> · Powered by{' '}
            <a
              href="https://www.legendaryone.in"
              target="_blank"
              rel="noreferrer"
              className="hover:underline text-ink-600 dark:text-ink-200 font-medium"
            >
              Legendary One
            </a>{' '}
            — Where Innovation Meets Excellence
          </span>
          <span>
            {DEMO_ROLES[activeRole].label} · Offline-capable synthetic demo (no external backend)
          </span>
        </footer>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
