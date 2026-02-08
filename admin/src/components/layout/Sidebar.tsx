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
  { to: '/revenue', icon: DollarSign, label: 'Revenue', ownerOnly: true },
  { to: '/settings', icon: Settings, label: 'Settings', ownerOnly: false },
];

const adminNavItems = [
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/clubs', icon: Building2, label: 'Clubs' },
  { to: '/admin/stats', icon: BarChart3, label: 'Platform Stats' },
];

const SIDEBAR_COLLAPSED_KEY = 'sidebar_collapsed';

export default function Sidebar() {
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

  return (
    <aside
      className={cn(
        'bg-white border-r border-border h-screen flex flex-col transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Header */}
      <div className={cn(
        'border-b border-border flex items-center',
        collapsed ? 'p-4 justify-center' : 'p-6'
      )}>
        {collapsed ? (
          <span className="text-xl font-bold text-primary">P</span>
        ) : (
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-primary">PadelTime</h1>
            {club && (
              <p className="text-sm text-text-secondary mt-1 truncate">{club.name}</p>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2">
        <ul className="space-y-1">
          {visibleNavItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-lg transition-colors',
                    collapsed ? 'justify-center p-3' : 'gap-3 px-4 py-3',
                    isActive
                      ? 'bg-primary text-white'
                      : 'text-text-secondary hover:bg-background-secondary hover:text-text'
                  )
                }
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {!collapsed && <span className="font-medium">{item.label}</span>}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Admin Section */}
        {isAdmin && (
          <>
            <div className={cn('my-3 border-t border-border', collapsed ? 'mx-2' : 'mx-3')} />
            {!collapsed && (
              <p className="px-4 py-1 text-xs font-semibold text-text-tertiary uppercase tracking-wider">
                Admin
              </p>
            )}
            <ul className="space-y-1">
              {adminNavItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center rounded-lg transition-colors',
                        collapsed ? 'justify-center p-3' : 'gap-3 px-4 py-3',
                        isActive
                          ? 'bg-red-600 text-white'
                          : 'text-text-secondary hover:bg-background-secondary hover:text-text'
                      )
                    }
                  >
                    <item.icon className="w-5 h-5 flex-shrink-0" />
                    {!collapsed && <span className="font-medium">{item.label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-border">
        {collapsed ? (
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

        {/* Collapse Toggle */}
        {collapsed ? (
          <Tooltip content="Expand sidebar" position="bottom">
            <button
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              className="flex items-center justify-center w-full p-3 rounded-lg text-text-secondary hover:bg-background-secondary hover:text-text transition-colors mt-1"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </Tooltip>
        ) : (
          <button
            onClick={toggleCollapsed}
            aria-label="Collapse sidebar"
            className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-text-secondary hover:bg-background-secondary hover:text-text transition-colors mt-1"
          >
            <ChevronLeft className="w-5 h-5 flex-shrink-0" />
            <span className="font-medium">Collapse</span>
          </button>
        )}
      </div>
    </aside>
  );
}
