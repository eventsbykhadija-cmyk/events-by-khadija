import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Search, Eye, Pencil, Copy, Archive, ArchiveRestore, Trash2, ArrowLeft,
  CalendarDays, MapPin, Users, Wallet, Receipt, TrendingUp, AlertTriangle,
  FileUp, X, Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections, createRecord, fileToDataUrl } from '../../lib/store';
import { eventFinancials, money, fmtDate, toNum, toneFor, todayISO } from '../../lib/finance';
import { usePermissions } from '../../lib/permissions';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, StatCard, sortRows, nextSort, Th,
} from '../../components/admin/AdminUI';

const CATEGORIES = ['Wedding', 'Birthday', 'Corporate Event', 'Conference', 'Concert', 'Private Party', 'Exhibition', 'Other'];
const STATUSES = ['Inquiry', 'Quotation Sent', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'];
const PAGE_SIZE = 10;

const blankForm = {
  name: '', client_id: '', client_name: '', client_phone: '', client_email: '',
  category: 'Wedding', event_date: todayISO(), start_time: '', end_time: '',
  venue_name: '', venue_address: '', expected_guests: '', description: '',
  budget: '', agreed_price: '', status: 'Confirmed', notes: '', manager_staff_id: '',
  advance_payment: '', advance_method: 'Bank Transfer',
};

const Events = () => {
  const { can } = usePermissions();
  const { rows: events, loading, create, update, remove } = useCollection('events');
  const { data } = useCollections(['expenses', 'client_payments', 'staff', 'clients']);
  const expenses = data.expenses || [];
  const payments = data.client_payments || [];
  const staff = data.staff || [];
  const clients = data.clients || [];

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'event_date', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [formStaffIds, setFormStaffIds] = useState([]);
  const [saving, setSaving] = useState(false);

  const [detailId, setDetailId] = useState(null);
  const [detailNotes, setDetailNotes] = useState('');
  const [detailStaffIds, setDetailStaffIds] = useState([]);

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = events.filter((ev) => (showArchived ? true : !ev.archived));
    if (statusFilter !== 'All') list = list.filter((ev) => ev.status === statusFilter);
    if (categoryFilter !== 'All') list = list.filter((ev) => ev.category === categoryFilter);
    if (q) {
      list = list.filter((ev) =>
        [ev.name, ev.event_code, ev.event_id, ev.client_name, ev.venue_name, ev.category]
          .some((v) => String(v || '').toLowerCase().includes(q)));
    }
    return sortRows(list, sort);
  }, [events, search, statusFilter, categoryFilter, showArchived, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const detailEvent = detailId ? events.find((e) => e.id === detailId) : null;
  const detailFin = detailEvent ? eventFinancials(detailEvent, expenses, payments) : null;
  const detailPayments = detailId ? payments.filter((p) => p.event_id === detailId) : [];

  const openCreate = () => {
    setEditing(null);
    setForm(blankForm);
    setFormStaffIds([]);
    setFormOpen(true);
  };

  const openEdit = (ev) => {
    setEditing(ev);
    setForm({
      name: ev.name || '', client_id: ev.client_id || '', client_name: ev.client_name || ev.customer_name || '',
      client_phone: ev.client_phone || '', client_email: ev.client_email || '',
      category: ev.category || 'Wedding', event_date: ev.event_date ? String(ev.event_date).slice(0, 10) : '',
      start_time: ev.start_time || '', end_time: ev.end_time || '',
      venue_name: ev.venue_name || ev.event_location || '', venue_address: ev.venue_address || '',
      expected_guests: ev.expected_guests ?? '', description: ev.description || '',
      budget: ev.budget ?? ev.total_budget ?? '', agreed_price: ev.agreed_price ?? '',
      status: ev.status || 'Inquiry', notes: ev.notes || '', manager_staff_id: ev.manager_staff_id || '',
      advance_payment: '', advance_method: 'Bank Transfer',
    });
    setFormStaffIds(ev.staff_ids || []);
    setFormOpen(true);
  };

  const pickClient = (e) => {
    const clientId = e.target.value;
    const client = clients.find((c) => c.id === clientId);
    setForm((f) => ({
      ...f,
      client_id: clientId,
      client_name: client ? client.full_name : f.client_name,
      client_phone: client ? client.phone || f.client_phone : f.client_phone,
      client_email: client ? client.email || f.client_email : f.client_email,
    }));
  };

  const toggleStaff = (setter) => (id) => setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submitForm = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Event name is required');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        client_id: form.client_id || null,
        client_name: form.client_name,
        client_phone: form.client_phone,
        client_email: form.client_email,
        category: form.category,
        event_date: form.event_date || null,
        start_time: form.start_time,
        end_time: form.end_time,
        venue_name: form.venue_name,
        venue_address: form.venue_address,
        expected_guests: toNum(form.expected_guests),
        description: form.description,
        notes: form.notes,
        budget: toNum(form.budget),
        agreed_price: toNum(form.agreed_price),
        status: form.status,
        manager_staff_id: form.manager_staff_id || null,
        staff_ids: formStaffIds,
      };
      let savedEvent;
      if (editing) {
        savedEvent = await update(editing.id, { ...payload, actual_cost: eventFinancials(editing, expenses, payments).totalExpenses });
        toast.success('Event updated');
      } else {
        savedEvent = await create({ ...payload, documents: [] });
        const advance = toNum(form.advance_payment);
        if (advance > 0) {
          await createRecord('client_payments', {
            event_id: savedEvent.id,
            client_id: payload.client_id || null,
            client_name: payload.client_name,
            amount: advance,
            payment_date: todayISO(),
            method: form.advance_method,
            type: 'advance',
            status: 'completed',
            reference: '',
            notes: 'Advance payment recorded at event creation',
          });
          toast.success(`Event created with ${money(advance)} advance recorded`);
        } else {
          toast.success('Event created');
        }
      }
      setFormOpen(false);
      if (!editing && savedEvent) setDetailId(savedEvent.id);
    } catch (err) {
      console.error(err);
      toast.error('Could not save the event');
    } finally {
      setSaving(false);
    }
  };

  const duplicateEvent = async (ev) => {
    try {
      const rest = { ...ev };
      delete rest.id;
      delete rest.event_code;
      delete rest.event_id;
      delete rest.created_at;
      delete rest.updated_at;
      const copy = await create({ ...rest, name: `${ev.name || 'Event'} (Copy)`, status: 'Inquiry', archived: false, documents: [] });
      toast.success(`Duplicated as ${copy.event_code}`);
    } catch {
      toast.error('Could not duplicate this event');
    }
  };

  const toggleArchive = async (ev) => {
    await update(ev.id, { archived: !ev.archived });
    toast.success(ev.archived ? 'Event restored' : 'Event archived');
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Event deleted');
      if (detailId === confirmDelete.id) setDetailId(null);
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this event');
    } finally {
      setDeleting(false);
    }
  };

  const openDetail = (ev) => {
    setDetailId(ev.id);
    setDetailNotes(ev.notes || '');
    setDetailStaffIds(ev.staff_ids || []);
  };

  const saveDetail = async (patch, message) => {
    if (!detailEvent) return;
    await update(detailEvent.id, patch);
    toast.success(message);
  };

  const onDocuments = async (e) => {
    const files = [...e.target.files];
    if (!files.length || !detailEvent) return;
    const docs = [...(detailEvent.documents || [])];
    for (const file of files) {
      const url = await fileToDataUrl(file);
      docs.push({ name: file.name, url, size: file.size, added_at: new Date().toISOString() });
    }
    await saveDetail({ documents: docs }, 'Documents attached');
    e.target.value = '';
  };

  const removeDocument = async (index) => {
    const docs = (detailEvent.documents || []).filter((_, i) => i !== index);
    await saveDetail({ documents: docs }, 'Document removed');
  };

  if (detailEvent && detailFin) {
    const receivedPct = detailFin.agreedPrice > 0 ? Math.min(100, (detailFin.revenueReceived / detailFin.agreedPrice) * 100) : 0;
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <button type="button" onClick={() => setDetailId(null)} className="inline-flex items-center gap-1.5 text-sm font-medium text-rosegold-600 hover:text-rosegold-700 mb-4">
          <ArrowLeft size={16} /> Back to events
        </button>
        <PageHeader
          title={detailEvent.name || 'Event'}
          subtitle={`${detailEvent.event_code || detailEvent.event_id || ''} · ${detailEvent.category || ''} · ${fmtDate(detailEvent.event_date)}`}
          actions={
            <>
              <Badge tone={toneFor('event', detailEvent.status)}>{detailEvent.status}</Badge>
              <button type="button" onClick={() => openEdit(detailEvent)} className="btn-primary"><Pencil size={15} /> Edit Event</button>
            </>
          }
        />

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-5">
          <StatCard label="Client Price (Agreed)" value={money(detailFin.agreedPrice)} icon={Wallet} tone="gold" />
          <StatCard label="Client Payments Received" value={money(detailFin.revenueReceived)} sub={`${money(detailFin.outstandingClient)} outstanding`} icon={Receipt} tone="sage" />
          <StatCard label="Total Expenses (Approved)" value={money(detailFin.totalExpenses)} sub={`${money(detailFin.paidToVendors)} paid to vendors`} icon={TrendingUp} tone="rose" />
          <StatCard label="Net Profit" value={money(detailFin.netProfit)} sub={`Margin ${detailFin.profitMargin}%`} icon={Wallet} tone="blush" />
        </div>

        <div className="grid lg:grid-cols-3 gap-5 mb-5">
          <div className="card p-5 lg:col-span-2">
            <h3 className="font-playfair text-lg font-semibold text-ink mb-4">Event Financial Sheet</h3>
            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              {[
                ['Total Event Budget', money(detailFin.budget)],
                ['Total Client Price', money(detailFin.agreedPrice)],
                ['Client Payments Received', money(detailFin.revenueReceived)],
                ['Refunds', money(detailFin.refunds)],
                ['Remaining Client Balance', money(detailFin.outstandingClient)],
                ['Total Expenses (approved)', money(detailFin.totalExpenses)],
                ['Paid to Vendors', money(detailFin.paidToVendors)],
                ['Outstanding Vendor Payments', money(detailFin.outstandingVendors)],
                ['Net Profit', money(detailFin.netProfit)],
                ['Profit Margin', `${detailFin.profitMargin}%`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-champagne-200/70 pb-2">
                  <dt className="text-stone-500">{k}</dt>
                  <dd className="font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5">
              <div className="flex justify-between text-xs text-stone-500 mb-1.5">
                <span>Budget utilization — {money(detailFin.totalExpenses)} of {money(detailFin.budget)}</span>
                <span className={detailFin.overBudget ? 'text-red-600 font-semibold' : ''}>{detailFin.budgetUtilization}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-beige overflow-hidden">
                <div className={`h-full rounded-full ${detailFin.overBudget ? 'bg-red-500' : 'bg-gradient-to-r from-primary-400 to-rosegold-400'}`} style={{ width: `${Math.min(100, detailFin.budgetUtilization)}%` }} />
              </div>
              {detailFin.overBudget && (
                <p className="flex items-center gap-1.5 text-sm text-red-600 mt-2"><AlertTriangle size={15} /> This event has exceeded its budget.</p>
              )}
              <div className="flex justify-between text-xs text-stone-500 mb-1.5 mt-4">
                <span>Client paid — {money(detailFin.revenueReceived)} of {money(detailFin.agreedPrice)}</span>
                <span>{Math.round(receivedPct)}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-beige overflow-hidden">
                <div className="h-full rounded-full bg-sage-500" style={{ width: `${receivedPct}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 mt-6">
              <Link to={`/expenses?event=${detailEvent.id}`} className="btn-primary"><Receipt size={15} /> Add Expense</Link>
              <Link to={`/payments?event=${detailEvent.id}`} className="btn-secondary"><Wallet size={15} /> Record Client Payment</Link>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-playfair text-lg font-semibold text-ink mb-3">Details</h3>
            <ul className="space-y-2.5 text-sm text-stone-600">
              <li className="flex gap-2"><Users size={16} className="text-rosegold-500 mt-0.5 shrink-0" /><span><strong className="text-ink font-medium">Client:</strong> {detailEvent.client_name || '—'} {detailEvent.client_phone ? `· ${detailEvent.client_phone}` : ''}</span></li>
              <li className="flex gap-2"><CalendarDays size={16} className="text-rosegold-500 mt-0.5 shrink-0" /><span>{fmtDate(detailEvent.event_date)}{detailEvent.start_time ? ` · ${detailEvent.start_time}` : ''}{detailEvent.end_time ? `–${detailEvent.end_time}` : ''}</span></li>
              <li className="flex gap-2"><MapPin size={16} className="text-rosegold-500 mt-0.5 shrink-0" /><span>{detailEvent.venue_name || '—'}{detailEvent.venue_address ? `, ${detailEvent.venue_address}` : ''}</span></li>
              <li className="flex gap-2"><Users size={16} className="text-rosegold-500 mt-0.5 shrink-0" /><span>Expected guests: {detailEvent.expected_guests || 0}</span></li>
            </ul>
            {detailEvent.description && <p className="mt-4 text-sm text-stone-600 leading-relaxed">{detailEvent.description}</p>}
            <div className="mt-5">
              <label className="block text-sm font-medium text-ink mb-1.5" htmlFor="event-notes">Event Notes</label>
              <textarea id="event-notes" rows={4} value={detailNotes} onChange={(e) => setDetailNotes(e.target.value)} className="input-field" placeholder="Production notes, run-of-show, special requests…" />
              <button type="button" onClick={() => saveDetail({ notes: detailNotes }, 'Notes saved')} className="btn-secondary mt-2.5 !py-2"><Save size={14} /> Save Notes</button>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-5 mb-5">
          <div className="card p-5">
            <h3 className="font-playfair text-lg font-semibold text-ink mb-3">Assigned Staff</h3>
            {staff.length ? (
              <>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {staff.map((s) => (
                    <label key={s.id} className="flex items-center gap-2.5 text-sm text-stone-700 rounded-lg border border-champagne-200 px-3 py-2 hover:bg-champagne-50 cursor-pointer">
                      <input type="checkbox" checked={detailStaffIds.includes(s.id)} onChange={() => toggleStaff(setDetailStaffIds)(s.id)} className="accent-[#B76E79] h-4 w-4" />
                      <span className="font-medium text-ink">{s.full_name}</span>
                      <span className="text-stone-500">· {s.role || 'Staff'}</span>
                    </label>
                  ))}
                </div>
                <button type="button" onClick={() => saveDetail({ staff_ids: detailStaffIds }, 'Staff assignments saved')} className="btn-secondary mt-3.5 !py-2"><Save size={14} /> Save Assignments</button>
              </>
            ) : (
              <p className="text-sm text-stone-500">No staff records yet. <Link to="/staff" className="text-rosegold-600 font-medium hover:underline">Add staff</Link> first.</p>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-playfair text-lg font-semibold text-ink">Documents & Images</h3>
              <label className="btn-secondary !py-2 cursor-pointer">
                <FileUp size={15} /> Attach
                <input type="file" multiple className="hidden" onChange={onDocuments} />
              </label>
            </div>
            {(detailEvent.documents || []).length ? (
              <ul className="space-y-2">
                {detailEvent.documents.map((doc, i) => (
                  <li key={`${doc.name}-${i}`} className="flex items-center justify-between gap-3 rounded-xl border border-champagne-200 px-3.5 py-2.5">
                    <a href={doc.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-rosegold-700 hover:underline truncate">{doc.name}</a>
                    <button type="button" aria-label={`Remove ${doc.name}`} onClick={() => removeDocument(i)} className="text-red-500 hover:text-red-700 shrink-0"><X size={16} /></button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">No documents attached. Upload contracts, floor plans or reference images.</p>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-champagne-200 flex items-center justify-between">
              <h3 className="font-playfair text-lg font-semibold text-ink">Event Expenses</h3>
              <Link to="/expenses" className="text-sm font-medium text-rosegold-600 hover:underline">All expenses</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[520px]">
                <thead className="bg-beige/70"><tr><th className={thCls}>Category</th><th className={thCls}>Vendor</th><th className={thCls}>Final</th><th className={thCls}>Paid</th><th className={thCls}>Approval</th></tr></thead>
                <tbody className="divide-y divide-champagne-200">
                  {detailFin.expenses.length ? detailFin.expenses.map((e) => (
                    <tr key={e.id} className="hover:bg-beige/70">
                      <td className={tdCls}>{e.category}<span className="block text-xs text-stone-400">{e.description}</span></td>
                      <td className={tdCls}>{e.vendor_name || '—'}</td>
                      <td className={tdCls}>{money(e.final_amount ?? e.amount)}</td>
                      <td className={tdCls}>{money(e.amount_paid)}</td>
                      <td className={tdCls}><Badge tone={toneFor('approval', e.approval_status)}>{e.approval_status || 'approved'}</Badge></td>
                    </tr>
                  )) : (
                    <tr><td colSpan="5" className="px-4 py-8 text-center text-stone-500">No expenses recorded for this event yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-champagne-200 flex items-center justify-between">
              <h3 className="font-playfair text-lg font-semibold text-ink">Client Payments</h3>
              <Link to="/payments" className="text-sm font-medium text-rosegold-600 hover:underline">All payments</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[480px]">
                <thead className="bg-beige/70"><tr><th className={thCls}>Date</th><th className={thCls}>Type</th><th className={thCls}>Method</th><th className={thCls}>Amount</th><th className={thCls}>Status</th></tr></thead>
                <tbody className="divide-y divide-champagne-200">
                  {detailPayments.length ? detailPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-beige/70">
                      <td className={tdCls}>{fmtDate(p.payment_date)}</td>
                      <td className={tdCls} style={{ textTransform: 'capitalize' }}>{p.type}</td>
                      <td className={tdCls}>{p.method}</td>
                      <td className={tdCls}>{p.type === 'refund' ? '−' : ''}{money(p.amount)}</td>
                      <td className={tdCls}><Badge tone={toneFor('paymentStatus', p.status === 'completed' ? 'Paid' : p.status)}>{p.status}</Badge></td>
                    </tr>
                  )) : (
                    <tr><td colSpan="5" className="px-4 py-8 text-center text-stone-500">No client payments recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const formFoot = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="event-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Event'}</button>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Event Management"
        subtitle="Create, schedule and financially track every event end to end."
        actions={
          can('events') && (
            <button type="button" onClick={openCreate} className="btn-primary"><Plus size={16} /> New Event</button>
          )
        }
      />

      <div className="card p-4 mb-5">
        <div className="grid md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by event, client, code or venue…" className="input-field pl-10" />
          </div>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field">
            <option>All</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="input-field">
            <option>All</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3.5">
          {['All', ...STATUSES].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${statusFilter === s ? 'bg-rosegold-600 text-white border-rosegold-600' : 'bg-white text-stone-600 border-champagne-300 hover:bg-beige'}`}
            >
              {s}
            </button>
          ))}
          <label className="ml-auto inline-flex items-center gap-2 text-sm text-stone-600 cursor-pointer">
            <input type="checkbox" checked={showArchived} onChange={(e) => { setShowArchived(e.target.checked); setPage(1); }} className="accent-[#B76E79] h-4 w-4" />
            Show archived
          </label>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading events…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <Th sortKey="event_code" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Event</Th>
                  <Th sortKey="client_name" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Client</Th>
                  <Th sortKey="event_date" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Date</Th>
                  <Th>Venue</Th>
                  <Th sortKey="budget" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Budget / Price</Th>
                  <Th sortKey="status" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Status</Th>
                  <th className={`${thCls} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((ev) => {
                  const fin = eventFinancials(ev, expenses, payments);
                  return (
                    <tr key={ev.id} className={`hover:bg-beige/70 ${ev.archived ? 'opacity-55' : ''}`}>
                      <td className={tdCls}>
                        <span className="font-medium text-ink block">{ev.name || 'Untitled event'}</span>
                        <span className="text-xs text-stone-400">{ev.event_code || ev.event_id} · {ev.category}</span>
                      </td>
                      <td className={tdCls}>{ev.client_name || ev.customer_name || '—'}<span className="block text-xs text-stone-400">{ev.client_phone || ''}</span></td>
                      <td className={tdCls}>{fmtDate(ev.event_date)}</td>
                      <td className={tdCls}>{ev.venue_name || ev.event_location || '—'}</td>
                      <td className={tdCls}>
                        <span className="block">{money(fin.budget)} budget</span>
                        <span className="text-xs text-stone-400">{money(fin.agreedPrice)} agreed · {money(fin.outstandingClient)} due</span>
                      </td>
                      <td className={tdCls}>
                        <Badge tone={toneFor('event', ev.status)}>{ev.status}</Badge>
                        {fin.overBudget && <span className="block text-[11px] text-red-600 font-medium mt-1">Over budget {fin.budgetUtilization}%</span>}
                      </td>
                      <td className={tdCls}>
                        <div className="flex justify-end gap-1.5">
                          <IconButton title="View financial sheet" onClick={() => openDetail(ev)}><Eye size={15} /></IconButton>
                          <IconButton title="Edit event" onClick={() => openEdit(ev)}><Pencil size={15} /></IconButton>
                          <IconButton title="Duplicate event" onClick={() => duplicateEvent(ev)}><Copy size={15} /></IconButton>
                          <IconButton title={ev.archived ? 'Restore event' : 'Archive event'} onClick={() => toggleArchive(ev)}>{ev.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}</IconButton>
                          <IconButton title="Delete event" danger onClick={() => setConfirmDelete(ev)}><Trash2 size={15} /></IconButton>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan="7"><EmptyState icon={CalendarDays} title="No events found" message="Adjust your filters, or create a new event to get started."><button type="button" onClick={openCreate} className="btn-primary"><Plus size={15} /> New Event</button></EmptyState></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? 'Edit Event' : 'Create New Event'} subtitle={editing ? editing.event_code : 'An event code is generated automatically'} onClose={() => setFormOpen(false)} size="4xl" footer={formFoot}>
        <form id="event-form" onSubmit={submitForm}>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Event Name *" className="sm:col-span-2 lg:col-span-1">
              <input value={form.name} onChange={set('name')} className="input-field" placeholder="Ayesha & Omar Wedding" required />
            </Field>
            <Field label="Client (from CRM)">
              <select value={form.client_id} onChange={pickClient} className="input-field">
                <option value="">— Enter manually below —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            </Field>
            <Field label="Client Name *">
              <input value={form.client_name} onChange={set('client_name')} className="input-field" placeholder="Full name" required />
            </Field>
            <Field label="Client Phone">
              <input value={form.client_phone} onChange={set('client_phone')} className="input-field" placeholder="+92 300 0000000" />
            </Field>
            <Field label="Client Email">
              <input type="email" value={form.client_email} onChange={set('client_email')} className="input-field" placeholder="client@example.com" />
            </Field>
            <Field label="Event Category">
              <select value={form.category} onChange={set('category')} className="input-field">
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Event Date">
              <input type="date" value={form.event_date} onChange={set('event_date')} className="input-field" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start Time"><input type="time" value={form.start_time} onChange={set('start_time')} className="input-field" /></Field>
              <Field label="End Time"><input type="time" value={form.end_time} onChange={set('end_time')} className="input-field" /></Field>
            </div>
            <Field label="Venue Name">
              <input value={form.venue_name} onChange={set('venue_name')} className="input-field" placeholder="Pearl Continental Ballroom" />
            </Field>
            <Field label="Venue Address" className="sm:col-span-2">
              <input value={form.venue_address} onChange={set('venue_address')} className="input-field" placeholder="Street, area, city" />
            </Field>
            <Field label="Expected Guests">
              <input type="number" min="0" value={form.expected_guests} onChange={set('expected_guests')} className="input-field" placeholder="300" />
            </Field>
            <Field label="Event Budget (PKR)">
              <input type="number" min="0" step="0.01" value={form.budget} onChange={set('budget')} className="input-field" placeholder="0" />
            </Field>
            <Field label="Agreed Client Price (PKR)">
              <input type="number" min="0" step="0.01" value={form.agreed_price} onChange={set('agreed_price')} className="input-field" placeholder="0" />
            </Field>
            {!editing ? (
              <>
                <Field label="Advance Payment (PKR)" hint="Recorded as an advance client payment">
                  <input type="number" min="0" step="0.01" value={form.advance_payment} onChange={set('advance_payment')} className="input-field" placeholder="0" />
                </Field>
                <Field label="Advance Method">
                  <select value={form.advance_method} onChange={set('advance_method')} className="input-field">
                    {['Cash', 'Bank Transfer', 'Credit/Debit Card', 'Online Payment', 'Other'].map((m) => <option key={m}>{m}</option>)}
                  </select>
                </Field>
              </>
            ) : (
              <Field label="Client Payments Received" hint="Manage payments in the Payments module">
                <input value={money(eventFinancials(editing, expenses, payments).revenueReceived)} readOnly className="input-field bg-beige/60" />
              </Field>
            )}
            <Field label="Event Status">
              <select value={form.status} onChange={set('status')} className="input-field">
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Event Manager">
              <select value={form.manager_staff_id} onChange={set('manager_staff_id')} className="input-field">
                <option value="">— Unassigned —</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}{s.role ? ` · ${s.role}` : ''}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <span className="block text-sm font-medium text-ink mb-1.5">Assign Staff</span>
              {staff.length ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 rounded-xl border border-champagne-200 bg-champagne-50/50 p-3 max-h-44 overflow-y-auto">
                  {staff.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                      <input type="checkbox" checked={formStaffIds.includes(s.id)} onChange={() => toggleStaff(setFormStaffIds)(s.id)} className="accent-[#B76E79] h-4 w-4 shrink-0" />
                      <span className="truncate">{s.full_name}{s.role ? ` · ${s.role}` : ''}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-stone-500 rounded-xl border border-dashed border-champagne-300 px-3.5 py-3">No staff records yet — add team members in the Staff module to assign them here.</p>
              )}
            </div>
            <Field label="Event Description" className="sm:col-span-2 lg:col-span-3">
              <textarea rows={3} value={form.description} onChange={set('description')} className="input-field" placeholder="Theme, program flow, special requirements…" />
            </Field>
            <Field label="Internal Notes" className="sm:col-span-2 lg:col-span-3">
              <textarea rows={2} value={form.notes} onChange={set('notes')} className="input-field" placeholder="Private production notes (not shared with client)" />
            </Field>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Event"
        message={`Permanently delete “${confirmDelete?.name || 'this event'}”? Its expenses and payments will remain in the records, but the event itself cannot be recovered. Consider archiving instead.`}
        confirmLabel="Delete Event"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

const thCls = 'px-3.5 sm:px-4 py-3 text-left text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide whitespace-nowrap';
const tdCls = 'px-3.5 sm:px-4 py-3 text-stone-600 align-top';

export default Events;
