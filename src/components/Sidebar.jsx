import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Logo from './Logo';
import { usePermissions, ROLE_LABELS } from '../lib/permissions';
import {
  LayoutDashboard, FileText, Calendar, CalendarDays, CreditCard, Wallet,
  Package, Users, User, Store, Settings, LogOut, Mail, Truck, BarChart3,
  Bell, Shield, X, Globe, ChevronsLeft, ChevronsRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/dashboard', module: 'dashboard', icon: LayoutDashboard },
  { name: 'Calendar & Tasks', path: '/calendar', module: 'calendar', icon: CalendarDays },
  { name: 'Events', path: '/events', module: 'events', icon: Calendar },
  { name: 'Inquiries', path: '/inquiries', module: 'inquiries', icon: Mail },
  { name: 'Quotations', path: '/quotations', module: 'quotations', icon: FileText },
  { name: 'Expenses', path: '/expenses', module: 'expenses', icon: CreditCard },
  { name: 'Payments', path: '/payments', module: 'payments', icon: Wallet },
  { name: 'Clients', path: '/clients', module: 'clients', icon: Users },
  { name: 'Vendors', path: '/vendors', module: 'vendors', icon: Truck },
  { name: 'Staff', path: '/staff', module: 'staff', icon: User },
  { name: 'Inventory', path: '/inventory', module: 'inventory', icon: Package },
  { name: 'Reports', path: '/reports', module: 'reports', icon: BarChart3 },
  { name: 'Notifications', path: '/notifications', module: 'notifications', icon: Bell },
  { name: 'Services', path: '/services-admin', module: 'services', icon: Store },
  { name: 'Website CMS', path: '/website-cms', module: 'website_cms', icon: Globe },
  { name: 'Roles & Permissions', path: '/roles', module: 'roles', icon: Shield },
  { name: 'Settings', path: '/settings', module: 'settings', icon: Settings },
  { name: 'Security', path: '/security', module: 'settings', icon: Settings },
];

const sidebarItemVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.3 } },
};

const sidebarCollapseVariants = {
  hidden: { width: 0, opacity: 0 },
  visible: { width: 'auto', opacity: 1 },
};

const SidebarContent = ({ onNavigate, collapsed = false, onToggleCollapsed }) => {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { role, can } = usePermissions();

  const visibleItems = NAV_ITEMS.filter((item) => can(item.module));
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Team Member';

  return (
    <div className="flex h-full flex-col">
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} min-h-16 px-4 py-2 border-b border-champagne-200 shrink-0 transition-all duration-300`}>
        <Logo compact markOnly={collapsed} animate={!collapsed} />
        <div className="flex items-center gap-1">
          {onToggleCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:text-rosegold-600 hover:bg-beige transition-all active:scale-95"
            >
              {collapsed ? <ChevronsRight size={17} /> : <ChevronsLeft size={17} />}
            </button>
          )}
          {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-full text-stone-500 hover:text-rosegold-600 hover:bg-beige"
          >
            <X size={18} />
          </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {visibleItems.map((item) => {
          const isActive = location.pathname === item.path
            || (item.path === '/clients' && location.pathname === '/customers');
          const Icon = item.icon;
          return (
            <motion.div
              key={item.path}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="hidden lg:block"
            >
              <Link
                key={item.path}
                to={item.path}
                title={collapsed ? item.name : undefined}
                onClick={onNavigate}
                className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 hover:translate-x-0.5 active:scale-[0.98] ${
                  isActive
                    ? 'bg-rosegold-50 text-rosegold-600 shadow-[inset_3px_0_0_0_#B98F3E]'
                    : 'text-stone-600 hover:bg-beige hover:text-rosegold-600'
                }`}

              >
                <Icon size={19} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.name}</span>}
              </Link>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {!visibleItems.length && (
        <p className="text-sm text-stone-400 px-3 py-4 leading-relaxed">
          No modules are enabled for your role yet. Ask a Super Admin to update your permissions.
        </p>
      )}

      <div className="p-4 border-t border-champagne-200 shrink-0 overflow-hidden">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} p-2.5 bg-beige/70 border border-champagne-200 rounded-xl transition-all duration-300`}>
          <div className="h-9 w-9 shrink-0 rounded-full bg-blush flex items-center justify-center text-rosegold-600 font-playfair font-semibold">
            {displayName.charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">{displayName}</p>
              <p className="text-[11px] text-stone-500 truncate">{ROLE_LABELS[role] || role}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={signOut}
          title={collapsed ? 'Sign Out' : undefined}
          className={`mt-2 w-full flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-3 py-2.5 text-sm font-medium text-stone-600 hover:bg-beige hover:text-rosegold-600 rounded-lg transition-all active:scale-[0.98]`}
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );
};

const Sidebar = ({ mobileOpen = false, onClose, collapsed = false, onToggleCollapsed }) => {
  return (
    <>
      <aside className={`hidden lg:flex ${collapsed ? 'w-20' : 'w-64'} shrink-0 h-screen sticky top-0 flex-col bg-ivory border-r border-champagne-200 z-40 transition-all duration-300`}>
        <SidebarContent collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} />
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { duration: 0.25 } },
              exit: { opacity: 0, transition: { duration: 0.2 } },
            }}
            className="fixed inset-0 z-[70] lg:hidden"
          >
            <button type="button" aria-label="Close menu" onClick={onClose} className="absolute inset-0 bg-[#2E2118]/55 backdrop-blur-[2px]" />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-ivory border-r border-champagne-200 shadow-soft"
            >
              <SidebarContent onNavigate={onClose} />
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
