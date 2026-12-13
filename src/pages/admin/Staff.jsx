import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, Users, Wallet, CalendarDays, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections } from '../../lib/store';
import { money, fmtDate, toNum, toneFor } from '../../lib/finance';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, SearchBox, StatCard, Th, sortRows, nextSort,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 10;
const blankStaff = {
  full_name: '', role: '', email: '', phone: '', salary: '', salary_paid: '',
  attendance_present: '', attendance_absent: '', attendance_late: '',
  performance_notes: '', is_active: true,
};

const salaryStatus = (s) => {
  const salary = toNum(s.salary);
  const paid = toNum(s.salary_paid);
  if (salary > 0 && paid >= salary) return 'Paid';
  if (paid > 0) return 'Partial';
  return 'Unpaid';
};

const Staff = () => {
  const { rows: staff, loading, create, update, remove } = useCollection('staff');
  const { data } = useCollections(['events']);
  const events = data.events || [];

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'full_name', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankStaff);
  const [saving, setSaving] = useState(false);
  const [viewStaff, setViewStaff] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const assignedEventsFor = (member) =>
    events.filter((ev) => (ev.staff_ids || []).includes(member.id) || ev.manager_staff_id === member.id);

  const enriched = useMemo(
    () => staff.map((s) => ({
      ...s,
      _assigned: assignedEventsFor(s).length,
      _status: salaryStatus(s),
      _outstanding: Math.max(toNum(s.salary) - toNum(s.salary_paid), 0),
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [staff, events],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = enriched;
    if (q) list = list.filter((s) => [s.full_name, s.role, s.email, s.phone].some((v) => String(v || '').toLowerCase().includes(q)));
    return sortRows(list, sort);
  }, [enriched, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totals = useMemo(() => ({
    payroll: enriched.reduce((s, x) => s + toNum(x.salary), 0),
    paid: enriched.reduce((s, x) => s + toNum(x.salary_paid), 0),
    outstanding: enriched.reduce((s, x) => s + x._outstanding, 0),
  }), [enriched]);

  const openCreate = () => { setEditing(null); setForm(blankStaff); setFormOpen(true); };
  const openEdit = (s) => {
    setEditing(s);
    const att = s.attendance && typeof s.attendance === 'object' ? s.attendance : {};
    setForm({
      full_name: s.full_name || '', role: s.role || '', email: s.email || '', phone: s.phone || '',
      salary: s.salary ?? '', salary_paid: s.salary_paid ?? '',
      attendance_present: att.present ?? '', attendance_absent: att.absent ?? '', attendance_late: att.late ?? '',
      performance_notes: s.performance_notes || '', is_active: s.is_active !== false,
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) return toast.error('Employee name is required');
    if (toNum(form.salary_paid) > toNum(form.salary) && toNum(form.salary) > 0) return toast.error('Salary paid cannot exceed the salary amount');
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name.trim(),
        role: form.role,
        email: form.email,
        phone: form.phone,
        salary: toNum(form.salary),
        salary_paid: toNum(form.salary_paid),
        attendance: {
          present: toNum(form.attendance_present),
          absent: toNum(form.attendance_absent),
          late: toNum(form.attendance_late),
        },
        performance_notes: form.performance_notes,
        is_active: form.is_active === true || form.is_active === 'true',
      };
      if (editing) await update(editing.id, payload);
      else await create(payload);
      toast.success(editing ? 'Staff member updated' : 'Staff member added');
      setFormOpen(false);
    } catch {
      toast.error('Could not save this staff member');
    } finally {
      setSaving(false);
    }
  };

  const paySalary = async (member) => {
    await update(member.id, { salary_paid: toNum(member.salary) });
    toast.success(`Salary marked paid for ${member.full_name}`);
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Staff member deleted');
      setConfirmDelete(null);
      setViewStaff(null);
    } catch {
      toast.error('Could not delete this staff member');
    } finally {
      setDeleting(false);
    }
  };

  const formFooter = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="staff-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Staff'}</button>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Staff & Team"
        subtitle="Team members, event assignments, salaries and attendance."
        actions={<button type="button" onClick={openCreate} className="btn-primary"><Plus size={16} /> Add Staff</button>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Active Staff" value={enriched.filter((s) => s.is_active !== false).length} icon={Users} tone="gold" />
        <StatCard label="Monthly Payroll" value={money(totals.payroll)} icon={Wallet} tone="rose" />
        <StatCard label="Salary Paid" value={money(totals.paid)} icon={CheckCircle2} tone="sage" />
        <StatCard label="Salary Outstanding" value={money(totals.outstanding)} icon={CalendarDays} tone="blush" />
      </div>

      <div className="card p-4 mb-5 max-w-xl">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, role, email, phone…" />
      </div>

      {loading ? (
        <LoadingState label="Loading team…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[880px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <Th sortKey="full_name" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Employee</Th>
                  <Th sortKey="role" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Role</Th>
                  <Th sortKey="_assigned" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Assigned Events</Th>
                  <Th sortKey="salary" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Salary</Th>
                  <Th>Payment Status</Th>
                  <Th>Status</Th>
                  <th className="px-4 py-3 text-right text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((s) => (
                  <tr key={s.id} className="hover:bg-beige/70">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2.5">
                        <span className="h-9 w-9 rounded-full bg-blush flex items-center justify-center text-rosegold-700 font-playfair font-semibold shrink-0">{(s.full_name || '?').charAt(0).toUpperCase()}</span>
                        <span>
                          <span className="font-medium text-ink block">{s.full_name}</span>
                          <span className="text-xs text-stone-400">{s.phone || s.email || ''}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{s.role || '—'}</td>
                    <td className="px-4 py-3 text-stone-600 font-medium">{s._assigned}</td>
                    <td className="px-4 py-3 text-stone-600">
                      <span className="block text-ink font-medium">{money(s.salary)}</span>
                      <span className="text-xs text-stone-400">{money(s.salary_paid)} paid</span>
                    </td>
                    <td className="px-4 py-3"><Badge tone={toneFor('paymentStatus', s._status)}>{s._status}</Badge></td>
                    <td className="px-4 py-3">
                      <Badge tone={s.is_active !== false ? 'bg-sage-100 text-sage-700' : 'bg-beige text-stone-700'}>{s.is_active !== false ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {s._outstanding > 0 && toNum(s.salary) > 0 && (
                          <button type="button" onClick={() => paySalary(s)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-full bg-sage-100 text-sage-700 border border-sage-200 hover:bg-sage-200 transition-colors">
                            <CheckCircle2 size={13} /> Pay Salary
                          </button>
                        )}
                        <IconButton title="View staff profile" onClick={() => setViewStaff(s)}><Eye size={15} /></IconButton>
                        <IconButton title="Edit staff member" onClick={() => openEdit(s)}><Pencil size={15} /></IconButton>
                        <IconButton title="Delete staff member" danger onClick={() => setConfirmDelete(s)}><Trash2 size={15} /></IconButton>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="7"><EmptyState icon={Users} title="No staff members found" message="Add team members, then assign them to events from the Events module."><button type="button" onClick={openCreate} className="btn-primary"><Plus size={15} /> Add Staff</button></EmptyState></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.full_name}` : 'Add Staff Member'} onClose={() => setFormOpen(false)} size="2xl" footer={formFooter}>
        <form id="staff-form" onSubmit={submit}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Employee Name *"><input value={form.full_name} onChange={set('full_name')} className="input-field" required placeholder="Full name" /></Field>
            <Field label="Role"><input value={form.role} onChange={set('role')} className="input-field" placeholder="Decorator, Coordinator, Chef…" /></Field>
            <Field label="Phone"><input value={form.phone} onChange={set('phone')} className="input-field" /></Field>
            <Field label="Email"><input type="email" value={form.email} onChange={set('email')} className="input-field" /></Field>
            <Field label="Monthly Salary (PKR)"><input type="number" min="0" step="0.01" value={form.salary} onChange={set('salary')} className="input-field" placeholder="0" /></Field>
            <Field label="Salary Paid (PKR)"><input type="number" min="0" step="0.01" value={form.salary_paid} onChange={set('salary_paid')} className="input-field" placeholder="0" /></Field>
            <div className="sm:col-span-2 grid grid-cols-3 gap-3">
              <Field label="Days Present"><input type="number" min="0" value={form.attendance_present} onChange={set('attendance_present')} className="input-field" placeholder="0" /></Field>
              <Field label="Days Absent"><input type="number" min="0" value={form.attendance_absent} onChange={set('attendance_absent')} className="input-field" placeholder="0" /></Field>
              <Field label="Days Late"><input type="number" min="0" value={form.attendance_late} onChange={set('attendance_late')} className="input-field" placeholder="0" /></Field>
            </div>
            <Field label="Status">
              <select value={String(form.is_active)} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.value === 'true' }))} className="input-field">
                <option value="true">Active</option><option value="false">Inactive</option>
              </select>
            </Field>
            <Field label="Performance Notes" className="sm:col-span-2"><textarea rows={3} value={form.performance_notes} onChange={set('performance_notes')} className="input-field" placeholder="Strengths, reliability, training needs…" /></Field>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewStaff)} title={viewStaff?.full_name || 'Staff'} subtitle={viewStaff?.role} onClose={() => setViewStaff(null)} size="2xl"
        footer={viewStaff ? (<><button type="button" onClick={() => setViewStaff(null)} className="btn-secondary">Close</button><button type="button" onClick={() => openEdit(viewStaff)} className="btn-primary"><Pencil size={14} /> Edit</button></>) : null}>
        {viewStaff && (
          <div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <StatCard label="Salary" value={money(viewStaff.salary)} icon={Wallet} tone="gold" />
              <StatCard label="Paid" value={money(viewStaff.salary_paid)} icon={CheckCircle2} tone="sage" />
              <StatCard label="Outstanding" value={money(Math.max(toNum(viewStaff.salary) - toNum(viewStaff.salary_paid), 0))} icon={Users} tone="rose" />
              <StatCard label="Assigned Events" value={assignedEventsFor(viewStaff).length} icon={CalendarDays} tone="blush" />
            </div>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm mb-5">
              <p><span className="text-stone-400">Phone:</span> <span className="text-ink font-medium">{viewStaff.phone || '—'}</span></p>
              <p><span className="text-stone-400">Email:</span> <span className="text-ink font-medium">{viewStaff.email || '—'}</span></p>
              <p><span className="text-stone-400">Payment status:</span> <Badge tone={toneFor('paymentStatus', salaryStatus(viewStaff))}>{salaryStatus(viewStaff)}</Badge></p>
              <p><span className="text-stone-400">Attendance:</span> <span className="text-ink font-medium">{viewStaff.attendance?.present ?? 0} present · {viewStaff.attendance?.absent ?? 0} absent · {viewStaff.attendance?.late ?? 0} late</span></p>
            </div>
            {viewStaff.performance_notes && <p className="rounded-xl border border-champagne-200 bg-champagne-50 px-4 py-3 text-sm text-stone-600 mb-5"><strong className="text-ink">Performance notes:</strong> {viewStaff.performance_notes}</p>}
            <h3 className="font-playfair text-lg font-semibold text-ink mb-2.5">Assigned Events</h3>
            {assignedEventsFor(viewStaff).length ? (
              <ul className="space-y-2">
                {assignedEventsFor(viewStaff).map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between rounded-xl border border-champagne-200 px-4 py-2.5 text-sm">
                    <span className="font-medium text-ink">{ev.name || ev.event_code}{ev.manager_staff_id === viewStaff.id ? ' · Manager' : ''}</span>
                    <span className="text-stone-500">{fmtDate(ev.event_date)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">Not assigned to any events yet — assign from the Events module.</p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Staff Member"
        message={`Permanently delete “${confirmDelete?.full_name}” from the team? Event assignments referencing them will be cleared on next edit.`}
        confirmLabel="Delete Staff"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

export default Staff;
