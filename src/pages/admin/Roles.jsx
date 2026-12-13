import { useMemo, useState } from 'react';
import { Shield, ShieldCheck, RotateCcw, Save, Info, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  ROLES, ROLE_LABELS, MODULES, DEFAULT_PERMISSIONS, getPermissionMatrix,
  savePermissionMatrix, usePermissions, getDemoRole, setDemoRole,
} from '../../lib/permissions';
import { PageHeader, Badge, Field } from '../../components/admin/AdminUI';

const MODULE_LABELS = {
  dashboard: 'Dashboard',
  events: 'Events',
  expenses: 'Expenses',
  payments: 'Payments',
  clients: 'Clients',
  vendors: 'Vendors',
  staff: 'Staff',
  inventory: 'Inventory',
  calendar: 'Calendar & Tasks',
  reports: 'Reports',
  inquiries: 'Inquiries',
  quotations: 'Quotations',
  services: 'Services Admin',
  notifications: 'Notifications',
  roles: 'Roles & Permissions',
  settings: 'Settings',
  website_cms: 'Website CMS',
};

const SPECIAL = [
  { key: 'approve_expenses', label: 'Approve / reject expenses' },
  { key: 'delete_financials', label: 'Delete financial records' },
  { key: 'manage_roles', label: 'Manage roles & permissions' },
  { key: 'edit_website', label: 'Edit website content (CMS drafts)' },
  { key: 'publish_website', label: 'Publish website changes' },
];

const ROLE_DESCRIPTIONS = {
  super_admin: 'Full control over every module, including roles and approvals.',
  admin: 'Runs day-to-day operations; cannot change permission settings.',
  event_manager: 'Manages events, tasks, vendors and inventories; records expenses but cannot approve them.',
  accountant: 'Handles payments, expenses and reports; cannot manage staff or inventory.',
  staff_member: 'Sees only their dashboard, calendar and notifications.',
};

const Roles = () => {
  const { role, can } = usePermissions();
  const [matrix, setMatrix] = useState(() => getPermissionMatrix());
  const [savedAt, setSavedAt] = useState(null);
  const canManage = can('manage_roles') || role === 'super_admin';

  const demoRole = useMemo(() => getDemoRole(), []);
  const [previewRole, setPreviewRole] = useState(demoRole);

  const toggle = (r, key) => {
    if (!canManage || r === 'super_admin') return;
    setMatrix((m) => ({
      ...m,
      [r]: { ...m[r], [key]: !m[r]?.[key] },
    }));
  };

  const save = () => {
    savePermissionMatrix(matrix);
    setSavedAt(new Date());
    toast.success('Permission matrix saved on this device');
  };

  const reset = () => {
    setMatrix(DEFAULT_PERMISSIONS);
    savePermissionMatrix(DEFAULT_PERMISSIONS);
    setSavedAt(new Date());
    toast.success('Permissions reset to defaults');
  };

  const applyPreviewRole = () => {
    setDemoRole(previewRole);
    toast.success(`Previewing as ${ROLE_LABELS[previewRole]} — reloading…`);
    setTimeout(() => window.location.reload(), 500);
  };

  const cell = (r, key) => {
    const enabled = Boolean(matrix[r]?.[key]);
    const locked = r === 'super_admin' || !canManage;
    return (
      <td className="px-3 py-2.5 text-center">
        <button
          type="button"
          disabled={locked}
          onClick={() => toggle(r, key)}
          aria-label={`${enabled ? 'Disable' : 'Enable'} ${r} ${key}`}
          aria-pressed={enabled}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${enabled ? 'bg-primary-500' : 'bg-stone-300'} ${locked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:opacity-90'}`}
        >
          <span className={`inline-block h-4.5 w-4.5 h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'}`} />
        </button>
      </td>
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Control which modules each role can open. Changes apply immediately in this workspace and are enforced by database rules when Supabase is connected."
        actions={(
          <>
            <button type="button" className="btn-secondary" onClick={reset} disabled={!canManage}>
              <RotateCcw size={15} /> Reset defaults
            </button>
            <button type="button" className="btn-primary" onClick={save} disabled={!canManage}>
              <Save size={15} /> Save permissions
            </button>
          </>
        )}
      />

      {!canManage && (
        <div className="card !border-rosegold-200 bg-rosegold-50/60 p-4 sm:p-5 mb-5 flex gap-3 items-start">
          <Info size={18} className="text-rosegold-600 shrink-0 mt-0.5" />
          <p className="text-sm text-stone-600 leading-relaxed">
            You are signed in as <strong className="text-ink">{ROLE_LABELS[role]}</strong>, which cannot manage permissions.
            The matrix below is read-only — a Super Admin can change it.
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-5">
        {ROLES.map((r) => (
          <div key={r} className={`card p-4 ${r === role ? '!border-primary-400 ring-1 ring-primary-300' : ''}`}>
            <div className="flex items-center gap-2 mb-1.5">
              {r === 'super_admin' ? <ShieldCheck size={17} className="text-champagne-600" /> : <Shield size={17} className="text-rosegold-500" />}
              <p className="font-playfair font-semibold text-ink text-sm">{ROLE_LABELS[r]}</p>
            </div>
            <p className="text-xs text-stone-500 leading-relaxed">{ROLE_DESCRIPTIONS[r]}</p>
            {r === role && <Badge tone="bg-champagne-100 text-champagne-700 mt-2">You are here</Badge>}
          </div>
        ))}
      </div>

      <div className="card p-4 sm:p-5 mb-5">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div>
            <h3 className="font-playfair text-lg font-semibold text-ink flex items-center gap-2"><Users size={18} className="text-rosegold-500" /> Demo role preview</h3>
            <p className="text-sm text-stone-500 mt-1 max-w-xl leading-relaxed">
              While Supabase is not configured, switch roles to test exactly what each team member sees.
              The sidebar and pages will re-lock to that role after reloading.
            </p>
          </div>
          <div className="md:ml-auto flex flex-wrap items-end gap-3 shrink-0">
            <Field label="Preview as role">
              <select className="input-field md:!w-56" value={previewRole} onChange={(e) => setPreviewRole(e.target.value)}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </Field>
            <button type="button" className="btn-primary" onClick={applyPreviewRole}>Apply & reload</button>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-champagne-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-playfair text-lg font-semibold text-ink">Module Access</h2>
          {savedAt && <span className="text-xs text-stone-400">Saved {savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-beige/70 border-b border-champagne-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase tracking-wide">Module</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-3 py-3 text-center text-xs font-semibold text-stone-500 uppercase tracking-wide whitespace-nowrap">
                    {ROLE_LABELS[r]}
                    {r === 'super_admin' && <span className="block normal-case font-medium text-[10px] text-stone-400">always on</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-champagne-100">
              {MODULES.map((m) => (
                <tr key={m} className="hover:bg-beige/50">
                  <td className="px-4 py-2.5 font-medium text-ink">{MODULE_LABELS[m] || m}</td>
                  {ROLES.map((r) => cell(r, m))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-4 sm:p-5 border-t border-champagne-200">
          <h3 className="font-playfair text-base font-semibold text-ink mb-3">Special Financial Permissions</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-stone-500 uppercase tracking-wide">Permission</th>
                  {ROLES.map((r) => (
                    <th key={r} className="px-3 py-2 text-center text-xs font-semibold text-stone-500 uppercase tracking-wide">{ROLE_LABELS[r]}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {SPECIAL.map((s) => (
                  <tr key={s.key} className="hover:bg-beige/50">
                    <td className="px-4 py-2.5 font-medium text-ink">{s.label}</td>
                    {ROLES.map((r) => cell(r, s.key))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-stone-400 mt-4 leading-relaxed">
            Super Admin always has every permission. When Supabase is connected these settings are additionally
            enforced by row-level security policies in <code className="text-stone-500">supabase/schema.sql</code> — the UI lock is only the first line of defence.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Roles;
