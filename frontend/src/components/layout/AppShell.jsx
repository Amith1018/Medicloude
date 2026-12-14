import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Headphones,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import sidebarClinicImg from '@/assets/sidebar-clinic.jpg';
import { useAuth, ROLE_HOME_ROUTES } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { ROLE_LABELS, ROLE_NAV_ITEMS } from '@/routes/roleConfig';
import { opsApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Select } from '@/components/ui/input';
import { cn, formatDateTime } from '@/utils/cn';

export function AppShell({ children, title, subtitle }) {
  const { user, activeRole, activeHospitalId, logout, switchHospital } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const searchInputRef = useRef(null);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = ROLE_NAV_ITEMS[activeRole] || [];
  const filteredNav = navItems.filter((item) =>
    item.label.toLowerCase().includes(navSearch.trim().toLowerCase())
  );

  const notifQuery = useQuery({
    queryKey: ['notifications', user?.id, activeHospitalId],
    queryFn: () => opsApi.notifications({ per_page: 10 }),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id) => opsApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => opsApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast({ title: 'Notifications cleared', variant: 'success' });
    },
  });

  const handleHospitalSwitch = async (e) => {
    const newId = Number(e.target.value);
    if (!newId) return;
    try {
      const res = await switchHospital(newId);
      qc.invalidateQueries();
      toast({ title: 'Hospital context switched', variant: 'success' });
      const target = ROLE_HOME_ROUTES[res.active_role] || '/';
      navigate(target);
    } catch (err) {
      toast({ title: 'Unable to switch hospital', description: extractErrorMessage(err), variant: 'error' });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const memberships = user?.memberships || [];
  const activeHospital = memberships.find((m) => m.hospital_id === activeHospitalId);
  const notifications = notifQuery.data?.data || [];
  const unreadCount = notifQuery.data?.meta?.unread_count || 0;
  const firstName = (user?.full_name || 'User').split(' ')[0];
  const initial = (user?.full_name || 'U').charAt(0).toUpperCase();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#060c1f] text-slate-100 border-r border-white/10">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-500 flex items-center justify-center text-navy-950 shadow-md shrink-0">
            <Activity className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">MediCloude</p>
              <p className="text-[10px] text-cyan-300/80 tracking-wide truncate">
                Intelligent Hospital System
              </p>
            </div>
          )}
        </Link>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Sidebar User Profile Card */}
      {!collapsed && (
        <div className="mx-3 mt-3 p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-navy-950 shrink-0">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
              <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" title="Verified" />
            </div>
            <p className="text-[11px] text-slate-400 truncate">{ROLE_LABELS[activeRole] || activeRole}</p>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1 mc-scrollbar" aria-label="Primary Navigation">
        {filteredNav.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                active
                  ? 'mc-nav-active'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}

        {!collapsed && (
          <div className="pt-3 mt-3 border-t border-white/10 space-y-1">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <Headphones className="h-4 w-4 shrink-0 text-cyan-400" />
              <span>Support & Help</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-violet-400" />
              <span>Help & FAQ</span>
            </button>
          </div>
        )}
      </nav>

      {/* Bottom Clinic Illustration + Active Tenant (Staff only) + Sign Out */}
      <div className="p-3 border-t border-white/10 space-y-2.5">
        {!collapsed && activeHospital && activeRole !== 'PATIENT' && (
          <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs">
            <p className="text-slate-400 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-cyan-400" /> Active Tenant
            </p>
            <p className="font-semibold text-white truncate mt-0.5">{activeHospital.hospital_name}</p>
          </div>
        )}

        {!collapsed && (
          <div className="rounded-2xl overflow-hidden border border-white/10 relative h-24">
            <img src={sidebarClinicImg} alt="MediCloude Smart Clinic" className="w-full h-full object-cover opacity-90" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060c1f] via-transparent to-transparent" />
          </div>
        )}

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-300 border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/15 hover:text-rose-200 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className={cn('hidden lg:block shrink-0 transition-all duration-200', collapsed ? 'w-[74px]' : 'w-64')}>
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[82vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-border/60 bg-background/75 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-muted text-foreground"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">{title || 'Dashboard'}</h1>
              <p className="text-[11px] text-muted-foreground truncate hidden sm:block">
                {subtitle || `Welcome back, ${firstName} — manage your operations in one place.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Ctrl+K Search Bar */}
            <div className="hidden md:flex items-center relative w-64 lg:w-72">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredNav.length > 0) {
                    navigate(filteredNav[0].path);
                    setNavSearch('');
                  }
                }}
                placeholder="Quick jump menu..."
                className="h-9 w-full rounded-xl border border-border/80 bg-card/60 pl-8 pr-16 text-xs focus:outline-none focus:ring-2 focus:ring-ring backdrop-blur-md"
              />
              <span className="absolute right-2.5 pointer-events-none text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-mono">
                Ctrl+K
              </span>
            </div>

            {/* Hospital Switcher (Multi-hospital staff only) */}
            {memberships.length > 1 && activeRole !== 'PATIENT' && (
              <Select
                value={activeHospitalId || ''}
                onChange={handleHospitalSwitch}
                className="h-9 w-44 text-xs rounded-xl"
                aria-label="Switch hospital"
              >
                {memberships.map((m) => (
                  <option key={m.hospital_id} value={m.hospital_id}>
                    {m.hospital_name} ({m.role})
                  </option>
                ))}
              </Select>
            )}

            {/* Theme Toggle */}
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </Button>

            {/* Notification Bell */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl mc-glass shadow-2xl z-50 overflow-hidden">
                  <div className="p-3.5 border-b border-border/60 flex items-center justify-between">
                    <span className="text-sm font-semibold">Notifications</span>
                    <button
                      onClick={() => markAllMutation.mutate()}
                      className="text-xs text-cyan-500 dark:text-cyan-400 hover:underline flex items-center gap-1"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-border/50 mc-scrollbar">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-muted-foreground">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && markReadMutation.mutate(n.id)}
                          className={cn(
                            'p-3.5 text-xs cursor-pointer hover:bg-muted/40 transition-colors',
                            !n.is_read && 'bg-cyan-500/10'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">{n.title}</span>
                            {!n.is_read && <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />}
                          </div>
                          <p className="text-muted-foreground mt-1">{n.message}</p>
                          <p className="text-[10px] text-muted-foreground/80 mt-1">{formatDateTime(n.created_at)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Avatar Circle */}
            <div
              title={`${user?.full_name} (${ROLE_LABELS[activeRole] || activeRole})`}
              className="h-9 w-9 rounded-full bg-gradient-to-br from-violet-500 to-cyan-400 text-navy-950 font-bold text-sm flex items-center justify-center shadow-md shrink-0"
            >
              {initial}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      {/* Support & Help Modal */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent title="MediCloude Support & Quick Guide" description="24/7 clinical operations assistance & shortcuts">
          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60">
              <p className="font-semibold text-cyan-500 dark:text-cyan-300">Keyboard Shortcut</p>
              <p className="text-xs text-muted-foreground mt-1">
                Press <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono">Ctrl + K</kbd> anytime to filter sidebar modules and press Enter to jump.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60">
              <p className="font-semibold text-violet-500 dark:text-violet-300">Booking Appointments (Patients)</p>
              <p className="text-xs text-muted-foreground mt-1">
                Click <strong>Book Appointment</strong>, pick any active hospital from the dropdown, select a specialist, verify slot availability, and confirm.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <Button onClick={() => setHelpOpen(false)}>Got it</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
