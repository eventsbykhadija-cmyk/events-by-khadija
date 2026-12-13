import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye, Users, Mail, Phone, Building2, CalendarDays, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections } from '../../lib/store';
import { money, fmtDate, clientSummary, toneFor } from '../../lib/finance';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, SearchBox, StatCard, Th, sortRows, nextSort,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 10;
const blankClient = {
  full_name: '', phone: '', email: '', address: '', company_name: '', client_type: 'Individual', notes: '',
};

const Clients = () => {
  const { rows: clients, loading, create, update, remove } = useCollection('clients');
  const { data } = useCollections(['events', 'client_payments']);
  const events = data.events || [];
  const payments = data.client_payments || [];

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'full_name', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankClient);
  const [saving, setSaving] = useState(false);
  const [viewClient, setViewClient] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const enriched = useMemo(
    () => clients.map((c) => ({ client: c, summary: clientSummary(c, events, payments) })),
    [clients, events, payments],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = enriched;
    if (typeFilter !== 'All') list = list.filter((x) => x.client.client_type === typeFilter);
    if (q) {
      list = list.filter((x) => [x.client.full_name, x.client.email, x.client.phone, x.client.company_name, x.client.client_code]
        .some((v) => String(v || '').toLowerCase().includes(q)));
    }
    const flat = list.map((x) => ({ ...x.client, _events: x.summary.totalEvents, _revenue: x.summary.totalRevenue, _outstanding: x.summary.outstanding, _summary: x.summary }));
    return sortRows(flat, sort);
  }, [enriched, search, typeFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totals = useMemo(() => ({
    revenue: enriched.reduce((s, x) => s + x.summary.totalRevenue, 0),
    outstanding: enriched.reduce((s, x) => s + x.summary.outstanding, 0),
    events: enriched.reduce((s, x) => s + x.summary.totalEvents, 0),
  }), [enriched]);

  const openCreate = () => { setEditing(null); setForm(blankClient); setFormOpen(true); };
  const openEdit = (c) => {
    setEditing(c);
    setForm({
      full_name: c.full_name || '', phone: c.phone || '', email: c.email || '', address: c.address || '',
      company_name: c.company_name || '', client_type: c.client_type || 'Individual', notes: c.notes || '',
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) return toast.error('Client name is required');
    setSaving(true);
    try {
      if (editing) await update(editing.id, { ...form, full_name: form.full_name.trim() });
      else await create({ ...form, full_name: form.full_name.trim() });
      toast.success(editing ? 'Client updated' : 'Client added');
      setFormOpen(false);
      if (viewClient && editing) setViewClient((v) => ({ ...v, ...form }));
    } catch {
      toast.error('Could not save this client');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Client deleted');
      setConfirmDelete(null);
      setViewClient(null);
    } catch {
      toast.error('Could not delete this client');
    } finally {
      setDeleting(false);
    }
  };

  const viewSummary = viewClient ? clientSummary(viewClient, events, payments) : null;

  const formFooter = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="client-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Client'}</button>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Clients"
        subtitle="CRM — client profiles, event history, payments and outstanding balances."
        actions={<button type="button" onClick={openCreate} className="btn-primary"><Plus size={16} /> Add Client</button>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Total Clients" value={clients.length} icon={Users} tone="gold" />
        <StatCard label="Client Events" value={totals.events} icon={CalendarDays} tone="rose" />
        <StatCard label="Revenue Received" value={money(totals.revenue)} icon={Wallet} tone="sage" />
        <StatCard label="Outstanding Balances" value={money(totals.outstanding)} icon={Building2} tone="blush" sub="Across all client events" />
      </div>

      <div className="card p-4 mb-5">
        <div className="grid md:grid-cols-3 gap-3">
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email, phone, company…" className="md:col-span-2" />
          <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Client Types</option>
            <option>Individual</option><option>Corporate</option><option>Other</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading clients…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <Th sortKey="client_code" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Client</Th>
                  <Th>Contact</Th>
                  <Th sortKey="client_type" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Type</Th>
                  <Th sortKey="_events" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Events</Th>
                  <Th sortKey="_revenue" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Revenue Received</Th>
                  <Th sortKey="_outstanding" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Outstanding</Th>
                  <th className="px-4 py-3 text-right text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((c) => (
                  <tr key={c.id} className="hover:bg-beige/70">
                    <td className="px-4 py-3">
                      <span className="font-medium text-ink block">{c.full_name}</span>
                      <span className="text-xs text-stone-400">{c.client_code || ''}{c.company_name ? ` · ${c.company_name}` : ''}</span>
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      <span className="flex items-center gap-1.5"><Phone size={13} className="text-stone-400" />{c.phone || '—'}</span>
                      <span className="flex items-center gap-1.5 mt-0.5"><Mail size={13} className="text-stone-400" />{c.email || '—'}</span>
                    </td>
                    <td className="px-4 py-3"><Badge tone={c.client_type === 'Corporate' ? 'bg-sage-100 text-sage-700' : 'bg-rosegold-100 text-rosegold-700'}>{c.client_type || 'Individual'}</Badge></td>
                    <td className="px-4 py-3 text-stone-600 font-medium">{c._events}</td>
                    <td className="px-4 py-3 text-ink font-semibold">{money(c._revenue)}</td>
                    <td className="px-4 py-3 font-medium text-rosegold-700">{c._outstanding > 0 ? money(c._outstanding) : '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <IconButton title="View client profile" onClick={() => setViewClient(c)}><Eye size={15} /></IconButton>
                        <IconButton title="Edit client" onClick={() => openEdit(c)}><Pencil size={15} /></IconButton>
                        <IconButton title="Delete client" danger onClick={() => setConfirmDelete(c)}><Trash2 size={15} /></IconButton>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="7"><EmptyState icon={Users} title="No clients found" message="Add your first client, or adjust the search filters."><button type="button" onClick={openCreate} className="btn-primary"><Plus size={15} /> Add Client</button></EmptyState></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.full_name}` : 'Add Client'} onClose={() => setFormOpen(false)} size="2xl" footer={formFooter}>
        <form id="client-form" onSubmit={submit}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Client Name *"><input value={form.full_name} onChange={set('full_name')} className="input-field" required placeholder="Full name" /></Field>
            <Field label="Company Name"><input value={form.company_name} onChange={set('company_name')} className="input-field" placeholder="Optional — for corporate clients" /></Field>
            <Field label="Phone Number"><input value={form.phone} onChange={set('phone')} className="input-field" placeholder="+92 300 0000000" /></Field>
            <Field label="Email"><input type="email" value={form.email} onChange={set('email')} className="input-field" placeholder="client@example.com" /></Field>
            <Field label="Client Type">
              <select value={form.client_type} onChange={set('client_type')} className="input-field">
                <option>Individual</option><option>Corporate</option><option>Other</option>
              </select>
            </Field>
            <Field label="Address"><input value={form.address} onChange={set('address')} className="input-field" placeholder="City, area" /></Field>
            <Field label="Client Notes" className="sm:col-span-2">
              <textarea rows={3} value={form.notes} onChange={set('notes')} className="input-field" placeholder="Preferences, communication history, special notes…" />
            </Field>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewClient)} title={viewClient?.full_name || 'Client'} subtitle={viewClient?.client_code} onClose={() => setViewClient(null)} size="4xl"
        footer={
          viewClient ? (
            <>
              <button type="button" onClick={() => setViewClient(null)} className="btn-secondary">Close</button>
              <button type="button" onClick={() => openEdit(viewClient)} className="btn-primary"><Pencil size={14} /> Edit Client</button>
            </>
          ) : null
        }>
        {viewClient && viewSummary && (
          <div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <StatCard label="Total Events" value={viewSummary.totalEvents} icon={CalendarDays} tone="gold" />
              <StatCard label="Revenue Received" value={money(viewSummary.totalRevenue)} icon={Wallet} tone="sage" />
              <StatCard label="Agreed Total" value={money(viewSummary.agreedTotal)} icon={Building2} tone="rose" />
              <StatCard label="Outstanding" value={money(viewSummary.outstanding)} icon={Users} tone="blush" />
            </div>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm mb-5">
              <p><span className="text-stone-400">Phone:</span> <span className="text-ink font-medium">{viewClient.phone || '—'}</span></p>
              <p><span className="text-stone-400">Email:</span> <span className="text-ink font-medium">{viewClient.email || '—'}</span></p>
              <p><span className="text-stone-400">Company:</span> <span className="text-ink font-medium">{viewClient.company_name || '—'}</span></p>
              <p><span className="text-stone-400">Address:</span> <span className="text-ink font-medium">{viewClient.address || '—'}</span></p>
            </div>
            {viewClient.notes && <p className="rounded-xl border border-champagne-200 bg-champagne-50 px-4 py-3 text-sm text-stone-600 mb-5"><strong className="text-ink">Notes:</strong> {viewClient.notes}</p>}

            <h3 className="font-playfair text-lg font-semibold text-ink mb-2.5">Event History</h3>
            {viewSummary.events.length ? (
              <div className="rounded-2xl border border-champagne-200 overflow-hidden mb-5">
                <table className="w-full text-sm min-w-[520px]">
                  <thead className="bg-beige/70"><tr><th className={thCls}>Event</th><th className={thCls}>Date</th><th className={thCls}>Agreed</th><th className={thCls}>Status</th></tr></thead>
                  <tbody className="divide-y divide-champagne-200">
                    {viewSummary.events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-beige/70">
                        <td className={tdCls}><Link to="/events" className="font-medium text-rosegold-700 hover:underline">{ev.name || ev.event_code}</Link></td>
                        <td className={tdCls}>{fmtDate(ev.event_date)}</td>
                        <td className={tdCls}>{money(ev.agreed_price)}</td>
                        <td className={tdCls}><Badge tone={toneFor('event', ev.status)}>{ev.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-stone-500 mb-5">No events linked to this client yet.</p>
            )}

            <h3 className="font-playfair text-lg font-semibold text-ink mb-2.5">Payment History</h3>
            {viewSummary.payments.length ? (
              <div className="rounded-2xl border border-champagne-200 overflow-hidden">
                <table className="w-full text-sm min-w-[520px]">
                  <thead className="bg-beige/70"><tr><th className={thCls}>Date</th><th className={thCls}>Event</th><th className={thCls}>Type</th><th className={thCls}>Amount</th><th className={thCls}>Status</th></tr></thead>
                  <tbody className="divide-y divide-champagne-200">
                    {viewSummary.payments.map((p) => (
                      <tr key={p.id} className="hover:bg-beige/70">
                        <td className={tdCls}>{fmtDate(p.payment_date)}</td>
                        <td className={tdCls}>{events.find((e) => e.id === p.event_id)?.name || 'General'}</td>
                        <td className={tdCls} style={{ textTransform: 'capitalize' }}>{p.type}</td>
                        <td className={tdCls}>{p.type === 'refund' ? '−' : ''}{money(p.amount)}</td>
                        <td className={tdCls}><Badge tone={toneFor('paymentStatus', p.status === 'completed' ? 'Paid' : p.status)}>{p.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-stone-500">No payments recorded for this client yet.</p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Client"
        message={`Permanently delete client “${confirmDelete?.full_name}”? Linked events and payments will keep their records but lose the client link.`}
        confirmLabel="Delete Client"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

const thCls = 'px-3.5 sm:px-4 py-3 text-left text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide whitespace-nowrap';
const tdCls = 'px-3.5 sm:px-4 py-3 text-stone-600';

export default Clients;
