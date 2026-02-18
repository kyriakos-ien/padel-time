import { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Calendar, MapPin, Users, ContactRound, DollarSign, Settings, LogOut, ChevronLeft, ChevronRight, Building2, BarChart3 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useAuthStore } from '../../store/auth';
import Tooltip from '../ui/Tooltip';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', ownerOnly: false },
  { to: '/calendar', icon: Calendar, label: 'Calendar', ownerOnly: false },
  { to: '/courts', icon: MapPin, label: 'Courts', ownerOnly: false },
  { to: '/staff', icon: Users, label: 'Staff', ownerOnly: true },
  { to: '/players', icon: ContactRound, label: 'Players', ownerOnly: false },
  { to: '/revenue', icon: DollarSign, label: 'Payouts', ownerOnly: true },
  { to: '/settings', icon: Settings, label: 'Settings', ownerOnly: false },
];

const adminNavItems = [
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/clubs', icon: Building2, label: 'Clubs' },
  { to: '/admin/stats', icon: BarChart3, label: 'Platform Stats' },
];

const SIDEBAR_COLLAPSED_KEY = 'sidebar_collapsed';

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export default function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const { club, user, logout } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const isOwner = isAdmin || club?.owner_user_id === user?.id;

  // Filter nav items based on owner status
  const visibleNavItems = navItems.filter(item => !item.ownerOnly || isOwner);

  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    return saved === 'true';
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
  }, [collapsed]);

  const toggleCollapsed = () => setCollapsed(!collapsed);

  // On mobile overlay, always show expanded sidebar
  const showExpanded = !collapsed || mobileOpen;

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={cn(
          'bg-white border-r border-border flex flex-col transition-all duration-300',
          'fixed inset-y-0 left-0 z-50 md:static md:h-screen md:z-auto',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
          showExpanded ? 'w-64' : 'w-16'
        )}
      >
        {/* Floating Collapse Toggle — hidden on mobile */}
        <button
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden md:flex absolute -right-3 top-6 z-10 items-center justify-center w-6 h-6 bg-white border border-border rounded-full shadow-sm hover:bg-background-secondary hover:shadow transition-all"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 text-text-secondary" />
          ) : (
            <ChevronLeft className="w-4 h-4 text-text-secondary" />
          )}
        </button>

        {/* Header */}
        <div className={cn(
          'border-b border-border flex items-center',
          showExpanded ? 'p-6' : 'p-4 justify-center'
        )}>
          {showExpanded ? (
            <div className="flex-1 min-w-0">
              <img src="/text-logo.svg" alt="PadelTime" className="h-7 w-auto" />
              {club && (
                <p className="text-sm text-text-secondary mt-1 truncate">{club.name}</p>
              )}
            </div>
          ) : (
            <img src="/favicon.svg" alt="PadelTime" className="w-8 h-8" />
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-2 overflow-y-auto">
          <ul className="space-y-1">
            {visibleNavItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onMobileClose}
                  title={!showExpanded ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center rounded-lg transition-colors',
                      showExpanded ? 'gap-3 px-4 py-3' : 'justify-center p-3',
                      isActive
                        ? 'bg-primary text-white'
                        : 'text-text-secondary hover:bg-background-secondary hover:text-text'
                    )
                  }
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  {showExpanded && <span className="font-medium">{item.label}</span>}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Admin Section */}
          {isAdmin && (
            <>
              <div className={cn('my-3 border-t border-border', showExpanded ? 'mx-3' : 'mx-2')} />
              {showExpanded && (
                <p className="px-4 py-1 text-xs font-semibold text-text-tertiary uppercase tracking-wider">
                  Admin
                </p>
              )}
              <ul className="space-y-1">
                {adminNavItems.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onMobileClose}
                      title={!showExpanded ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center rounded-lg transition-colors',
                          showExpanded ? 'gap-3 px-4 py-3' : 'justify-center p-3',
                          isActive
                            ? 'bg-red-600 text-white'
                            : 'text-text-secondary hover:bg-background-secondary hover:text-text'
                        )
                      }
                    >
                      <item.icon className="w-5 h-5 flex-shrink-0" />
                      {showExpanded && <span className="font-medium">{item.label}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="p-2 border-t border-border">
          {!showExpanded ? (
            <Tooltip content="Log out" position="bottom">
              <button
                onClick={logout}
                aria-label="Log out"
                className="flex items-center justify-center w-full p-3 rounded-lg text-text-secondary hover:bg-background-secondary hover:text-text transition-colors"
              >
                <LogOut className="w-5 h-5 flex-shrink-0" />
              </button>
            </Tooltip>
          ) : (
            <button
              onClick={logout}
              aria-label="Log out"
              className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-text-secondary hover:bg-background-secondary hover:text-text transition-colors"
            >
              <LogOut className="w-5 h-5 flex-shrink-0" />
              <span className="font-medium">Log out</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
