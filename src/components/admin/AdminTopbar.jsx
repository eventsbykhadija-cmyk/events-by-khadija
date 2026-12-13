import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Moon, Sun, Globe } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCollections, readNotificationIds } from '../../lib/store';
import { buildNotifications } from '../../lib/finance';
import { usePermissions, ROLE_LABELS, setDemoRole, ROLES } from '../../lib/permissions';

const TITLES = {
  '/dashboard': 'Dashboard',
  '/inquiries': 'Inquiries',
  '/quotations': 'Quotations',
  '/events': 'Events',
  '/expenses': 'Expenses',
  '/payments': 'Payments',
  '/clients': 'Clients',
  '/customers': 'Clients',
  '/vendors': 'Vendors',
  '/staff': 'Staff',
  '/inventory': 'Inventory',
  '/calendar': 'Calendar & Tasks',
  '/reports': 'Reports',
  '/notifications': 'Notifications',
  '/roles': 'Roles & Permissions',
  '/services-admin': 'Services',
  '/website-cms': 'Website CMS',
  '/settings': 'Settings',
};

const THEME_KEY = 'ebk_theme';

function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* ignore */ }
}

function initialTheme() {
  try { return localStorage.getItem(THEME_KEY) === 'dark'; } catch { return false; }
}

const AdminTopbar = ({ onMenuClick }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { role, can, isDemo } = usePermissions();
  const { data } = useCollections(['events', 'expenses', 'client_payments', 'tasks']);

  const [dark, setDark] = useState(() => initialTheme());

  useEffect(() => {
    applyTheme(dark);
  }, [dark]);

  const unread = useMemo(() => {
    if (!can('notifications')) return 0;
    const list = buildNotifications({
      events: data.events || [],
      expenses: data.expenses || [],
      clientPayments: data.client_payments || [],
      tasks: data.tasks || [],
    });
    const read = readNotificationIds();
    return list.filter((n) => !read.has(n.id)).length;
  }, [data, can]);

  const title = TITLES[location.pathname] || 'Admin Panel';
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Team Member';

  return (
    <header className="admin-topbar sticky top-0 z-40 bg-ivory/90 backdrop-blur border-b border-champagne-200">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-full border border-champagne-300 text-stone-600 hover:bg-beige"
        >
          <Menu size={19} />
        </button>

        <div className="min-w-0">
          <p className="font-playfair text-base sm:text-lg font-semibold text-ink truncate leading-tight">{title}</p>
          <p className="text-[11px] sm:text-xs text-stone-400 truncate">Events by Khadija · Admin</p>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <Link to="/" className="hidden md:inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-rosegold-600">
            <Globe size={16} /> View website
          </Link>

          {isDemo && (
            <label className="hidden sm:flex items-center gap-2">
              <span className="text-xs font-medium text-stone-400">Role</span>
              <select
                value={role}
                onChange={(e) => { setDemoRole(e.target.value); window.location.reload(); }}
                className="input-field !w-auto !py-1.5 !px-3 !text-xs font-medium"
                aria-label="Preview role"
                title="Demo role preview — reloads with this role"
              >
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={dark ? 'Light theme' : 'Dark theme'}
            className="h-10 w-10 inline-flex items-center justify-center rounded-full border border-champagne-300 bg-white text-stone-600 hover:bg-beige hover:text-primary-600 transition-colors"
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {can('notifications') && (
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
              title="Notifications"
              className="relative h-10 w-10 inline-flex items-center justify-center rounded-full border border-champagne-300 bg-white text-stone-600 hover:bg-beige hover:text-rosegold-600 transition-colors"
            >
              <Bell size={17} />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rosegold-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </button>
          )}

          <div className="hidden sm:flex items-center gap-2.5 pl-1">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary-400 to-rosegold-400 text-white flex items-center justify-center font-playfair font-bold text-sm">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="hidden xl:block leading-tight">
              <p className="text-sm font-medium text-ink truncate max-w-[140px]">{displayName}</p>
              <p className="text-[11px] text-stone-400">{ROLE_LABELS[role] || role}{isDemo ? ' · demo' : ''}</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default AdminTopbar;
