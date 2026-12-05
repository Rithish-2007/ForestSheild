import {
  BellRinging,
  ChartLineUp,
  ClockCounterClockwise,
  FilePdf,
  List,
  MapTrifold,
  SignOut,
  TreeEvergreen,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { UserProfile } from '../types/api';

export type NavTab =
  | 'overview'
  | 'workspace'
  | 'alerts'
  | 'reports'
  | 'history'
  | 'admin';

interface NavbarIslandProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: UserProfile;
  openAlertCount: number;
  wsConnected: boolean;
  onLogout: () => void;
}

export function NavbarIsland({
  activeTab,
  onSelectTab,
  user,
  openAlertCount,
  wsConnected,
  onLogout,
}: NavbarIslandProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const items: Array<{
    id: NavTab;
    label: string;
    icon: typeof ChartLineUp;
    badge?: number;
    adminOnly?: boolean;
  }> = [
    { id: 'overview', label: 'Overview', icon: ChartLineUp },
    { id: 'workspace', label: 'Map & Analysis', icon: MapTrifold },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: BellRinging,
      badge: openAlertCount > 0 ? openAlertCount : undefined,
    },
    { id: 'reports', label: 'Reports', icon: FilePdf },
    { id: 'history', label: 'History', icon: ClockCounterClockwise },
    { id: 'admin', label: 'Users', icon: UsersThree, adminOnly: true },
  ];

  const visibleItems = items.filter(
    (item) => !item.adminOnly || user.role === 'ADMINISTRATOR',
  );

  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-[1400px] px-4">
      <div className="flex h-16 items-center justify-between rounded-full bg-[#111F18]/88 px-4 backdrop-blur-xl ring-1 ring-[#F3F6F1]/12 shadow-[0_10px_35px_rgba(0,0,0,0.35)]">
        {/* Brand */}
        <div className="flex items-center gap-2.5 pl-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#10B981]/15 ring-1 ring-[#10B981]/35 text-[#10B981]">
            <TreeEvergreen size={19} weight="duotone" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[#F3F6F1]">
              ForestShield
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#F3F6F1]/55">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  wsConnected ? 'bg-[#10B981]' : 'bg-[#F3F6F1]/40'
                }`}
              />
              <span>{wsConnected ? 'LIVE TELEMETRY' : 'SYNC READY'}</span>
            </div>
          </div>
        </div>

        {/* Desktop Pill Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#0B1410]'
                    : 'text-[#F3F6F1]/75 hover:text-[#F3F6F1]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="fs-nav-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#10B981]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <Icon size={15} weight={active ? 'bold' : 'duotone'} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                        active
                          ? 'bg-[#0B1410]/20 text-[#0B1410]'
                          : 'bg-[#10B981]/20 text-[#10B981]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* User Badge + Sign Out */}
        <div className="hidden items-center gap-3 lg:flex pr-1">
          <div className="text-right">
            <div className="text-xs font-semibold text-[#F3F6F1]">
              {user.name}
            </div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#10B981]">
              {user.role.replace('_', ' ')}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F6F1]/[0.06] text-[#F3F6F1]/80 ring-1 ring-[#F3F6F1]/12 transition-colors hover:bg-[#F3F6F1]/15 hover:text-[#F3F6F1] cursor-pointer"
          >
            <SignOut size={16} weight="duotone" />
          </button>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F6F1]/[0.07] text-[#F3F6F1] lg:hidden cursor-pointer"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X size={18} /> : <List size={18} />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="mt-2 rounded-2xl bg-[#111F18]/95 p-3 backdrop-blur-xl ring-1 ring-[#F3F6F1]/12 lg:hidden space-y-1"
          >
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium cursor-pointer ${
                    active
                      ? 'bg-[#10B981] text-[#0B1410]'
                      : 'text-[#F3F6F1]/80 hover:bg-[#F3F6F1]/[0.06]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="font-mono text-xs">{item.badge}</span>
                  )}
                </button>
              );
            })}
            <div className="border-t border-[#F3F6F1]/10 pt-2 mt-2 flex items-center justify-between px-2">
              <span className="text-xs text-[#F3F6F1]/70">{user.email}</span>
              <button
                type="button"
                onClick={onLogout}
                className="text-xs font-semibold text-[#10B981]"
              >
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
