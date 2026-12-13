import { useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured } from './store';

export const ROLES = ['super_admin', 'admin', 'event_manager', 'accountant', 'staff_member'];

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  event_manager: 'Event Manager',
  accountant: 'Accountant',
  staff_member: 'Staff Member',
};

export const MODULES = [
  'dashboard',
  'events',
  'expenses',
  'payments',
  'clients',
  'vendors',
  'staff',
  'inventory',
  'calendar',
  'reports',
  'inquiries',
  'quotations',
  'services',
  'notifications',
  'roles',
  'settings',
  'website_cms',
];

const ALL = Object.fromEntries(MODULES.map((m) => [m, true]));

export const DEFAULT_PERMISSIONS = {
  super_admin: { ...ALL, approve_expenses: true, delete_financials: true, manage_roles: true, edit_website: true, publish_website: true },
  admin: {
    ...ALL,
    roles: false,
    approve_expenses: true,
    delete_financials: true,
    manage_roles: false,
    edit_website: true,
    publish_website: false,
  },
  event_manager: {
    dashboard: true,
    events: true,
    expenses: true,
    payments: false,
    clients: true,
    vendors: true,
    staff: true,
    inventory: true,
    calendar: true,
    reports: false,
    inquiries: true,
    quotations: true,
    services: false,
    notifications: true,
    roles: false,
    settings: false,
    website_cms: false,
    approve_expenses: false,
    delete_financials: false,
    manage_roles: false,
    edit_website: false,
    publish_website: false,
  },
  accountant: {
    dashboard: true,
    events: true,
    expenses: true,
    payments: true,
    clients: true,
    vendors: true,
    staff: false,
    inventory: false,
    calendar: false,
    reports: true,
    inquiries: false,
    quotations: true,
    services: false,
    notifications: true,
    roles: false,
    settings: false,
    website_cms: false,
    approve_expenses: false,
    delete_financials: false,
    manage_roles: false,
    edit_website: false,
    publish_website: false,
  },
  staff_member: {
    dashboard: true,
    events: false,
    expenses: false,
    payments: false,
    clients: false,
    vendors: false,
    staff: false,
    inventory: false,
    calendar: true,
    reports: false,
    inquiries: false,
    quotations: false,
    services: false,
    notifications: true,
    roles: false,
    settings: false,
    website_cms: false,
    approve_expenses: false,
    delete_financials: false,
    manage_roles: false,
    edit_website: false,
    publish_website: false,
  },
};

const PERMISSIONS_KEY = 'ebk_permissions_v1';
const DEMO_ROLE_KEY = 'ebk_demo_role';

export function getPermissionMatrix() {
  try {
    const saved = JSON.parse(localStorage.getItem(PERMISSIONS_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const merged = {};
      for (const role of ROLES) {
        merged[role] = { ...DEFAULT_PERMISSIONS[role], ...(saved[role] || {}) };
      }
      return merged;
    }
  } catch {
    // corrupted storage -> fall through to defaults
  }
  return DEFAULT_PERMISSIONS;
}

export function savePermissionMatrix(matrix) {
  localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(matrix));
}

export function getPerms(role) {
  return getPermissionMatrix()[role] || DEFAULT_PERMISSIONS.staff_member;
}

export function can(role, permission) {
  return Boolean(getPerms(role)?.[permission]);
}

export function getDemoRole() {
  const saved = localStorage.getItem(DEMO_ROLE_KEY);
  return ROLES.includes(saved) ? saved : 'super_admin';
}

export function setDemoRole(role) {
  localStorage.setItem(DEMO_ROLE_KEY, role);
}

/**
 * Current actor role:
 * - Supabase mode: role from the signed-in user's metadata/profile.
 * - Demo/local mode: role switcher (localStorage), defaults to super_admin
 *   so every module is testable without a configured backend.
 * Real enforcement happens in Postgres RLS (see supabase/schema.sql).
 */
export function useRole() {
  const { user } = useAuth();
  return useMemo(() => {
    if (isSupabaseConfigured && user) {
      const role = user.user_metadata?.role || user.user_metadata?.user_role;
      return ROLES.includes(role) ? role : 'admin';
    }
    return getDemoRole();
  }, [user]);
}

export function usePermissions() {
  const role = useRole();
  const perms = useMemo(() => getPerms(role), [role]);
  return {
    role,
    perms,
    can: (permission) => Boolean(perms?.[permission]),
    isSuperAdmin: role === 'super_admin',
    isDemo: !isSupabaseConfigured,
  };
}
