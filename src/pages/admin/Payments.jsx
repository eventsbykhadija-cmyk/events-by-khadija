import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, FileText, RotateCcw, Wallet, Undo2, Clock3, Landmark } from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections } from '../../lib/store';
import { money, fmtDate, toNum, toneFor, validClientPayments, clientReceived, round2, todayISO } from '../../lib/finance';
import { downloadPaymentReceipt, downloadCSV, downloadExcel, downloadPDFTable, printTable } from '../../lib/exporters';
import { usePermissions } from '../../lib/permissions';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, ExportButtons, SearchBox, StatCard, Th, sortRows, nextSort,
} from '../../components/admin/AdminUI';

const METHODS = ['Cash', 'Bank Transfer', 'Credit/Debit Card', 'Online Payment', 'Other'];
const TYPES = ['advance', 'installment', 'final', 'refund'];
const PAGE_SIZE = 10;

const blankPayment = {
  event_id: '', client_id: '', client_name: '', amount: '', payment_date: todayISO(),
  method: 'Cash', type: 'installment', status: 'completed', reference: '', notes: '',
};

const exportColumns = [
  { key: 'payment_code', label: 'Receipt No.' },
  { key: (r) => fmtDate(r.payment_date), label: 'Date' },
  { key: 'client_name', label: 'Client' },
  { key: (r) => r._eventName || '', label: 'Event' },
  { key: 'type', label: 'Type' },
  { key: 'method', label: 'Method' },
  { key: (r) => (r.type === 'refund' ? -r.amount : r.amount), label: 'Amount' },
  { key: 'status', label: 'Status' },
  { key: 'reference', label: 'Reference' },
];

const Payments = () => {
  const [searchParams] = useSearchParams();
  const { can } = usePermissions();
  const { rows: payments, loading, create, update, remove } = useCollection('client_payments');
  const { data } = useCollections(['events', 'clients']);
  const events = data.events || [];
  const clients = data.clients || [];

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState(searchParams.get('event') || 'All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'payment_date', dir: 'desc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankPayment);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const enriched = useMemo(
    () => payments.map((p) => ({ ...p, _eventName: events.find((e) => e.id === p.event_id)?.name || '' })),
    [payments, events],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = enriched;
    if (eventFilter !== 'All') list = list.filter((p) => p.event_id === eventFilter);
    if (typeFilter !== 'All') list = list.filter((p) => p.type === typeFilter);
    if (statusFilter !== 'All') list = list.filter((p) => p.status === statusFilter);
    if (q) list = list.filter((p) => [p.payment_code, p.client_name, p._eventName, p.reference].some((v) => String(v || '').toLowerCase().includes(q)));
    return sortRows(list, sort);
  }, [enriched, search, eventFilter, typeFilter, statusFilter, sort]);

  const totals = useMemo(() => {
    const valid = validClientPayments(payments);
    const refunds = payments.filter((p) => p.type === 'refund' && p.status === 'completed').reduce((s, p) => s + toNum(p.amount), 0);
    const pending = payments.filter((p) => p.status === 'pending').reduce((s, p) => s + toNum(p.amount), 0);
    const outstanding = events.reduce((s, ev) => s + Math.max(toNum(ev.agreed_price) - clientReceived(ev.id, payments).net, 0), 0);
    return {
      received: round2(valid.reduce((s, p) => s + toNum(p.amount), 0) - refunds),
      refunds: round2(refunds),
      pending: round2(pending),
      outstanding: round2(outstanding),
    };
  }, [payments, events]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const selectedEvent = events.find((e) => e.id === form.event_id);
  const selectedOutstanding = selectedEvent
    ? round2(Math.max(toNum(selectedEvent.agreed_price) - clientReceived(selectedEvent.id, payments).net, 0))
    : null;

  const openCreate = (preset = {}) => {
    setEditing(null);
    setForm({
      ...blankPayment,
      event_id: preset.event_id || (eventFilter !== 'All' ? eventFilter : ''),
      type: preset.type || 'installment',
      payment_date: todayISO(),
    });
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      event_id: p.event_id || '', client_id: p.client_id || '', client_name: p.client_name || '',
      amount: p.amount ?? '', payment_date: p.payment_date ? String(p.payment_date).slice(0, 10) : todayISO(),
      method: p.method || 'Cash', type: p.type || 'installment', status: p.status || 'completed',
      reference: p.reference || '', notes: p.notes || '',
    });
    setFormOpen(true);
  };

  const pickEvent = (e) => {
    const eventId = e.target.value;
    const ev = events.find((x) => x.id === eventId);
    setForm((f) => ({
      ...f,
      event_id: eventId,
      client_id: ev?.client_id || f.client_id,
      client_name: ev ? ev.client_name || ev.customer_name || f.client_name : f.client_name,
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = toNum(form.amount);
    if (amount <= 0) return toast.error('Enter an amount greater than zero');
    if (form.type !== 'refund' && selectedEvent && form.status === 'completed' && amount > selectedOutstanding && selectedOutstanding >= 0) {
      return toast.error(`Amount exceeds the outstanding balance of ${money(selectedOutstanding)} for this event`);
    }
    setSaving(true);
    try {
      const payload = {
        event_id: form.event_id || null,
        client_id: form.client_id || null,
        client_name: form.client_name,
        amount,
        payment_date: form.payment_date || todayISO(),
        method: form.method,
        type: form.type,
        status: form.status,
        reference: form.reference,
        notes: form.notes,
      };
      if (editing) {
        await update(editing.id, payload);
        toast.success('Payment updated');
      } else {
        await create(payload);
        toast.success(form.type === 'refund' ? 'Refund recorded' : 'Payment recorded');
      }
      setFormOpen(false);
    } catch {
      toast.error('Could not save this payment');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    if (!can('delete_financials')) {
      toast.error('Only Super Admin / Admin can delete payment records');
      setConfirmDelete(null);
      return;
    }
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Payment deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this payment');
    } finally {
      setDeleting(false);
    }
  };

  const formFooter = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="payment-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Record Payment'}</button>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Income & Payments"
        subtitle="Client payments, advances, installments, refunds and outstanding balances."
        actions={<button type="button" onClick={() => openCreate()} className="btn-primary"><Plus size={16} /> Record Payment</button>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Net Received" value={money(totals.received)} icon={Wallet} tone="sage" />
        <StatCard label="Refunds Issued" value={money(totals.refunds)} icon={Undo2} tone="rose" />
        <StatCard label="Pending Payments" value={money(totals.pending)} icon={Clock3} tone="gold" />
        <StatCard label="Outstanding Client Balances" value={money(totals.outstanding)} icon={Landmark} tone="blush" />
      </div>

      <div className="card p-4 mb-5">
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search receipt, client, event, reference…" />
          <select value={eventFilter} onChange={(e) => { setEventFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Events</option>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Types</option>
            {TYPES.map((t) => <option key={t} value={t} className="capitalize">{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Statuses</option>
            {['completed', 'pending', 'failed', 'refunded'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="mt-3.5">
          <ExportButtons
            onCsv={() => { downloadCSV('client-payments', exportColumns, filtered); toast.success('CSV exported'); }}
            onExcel={async () => { await downloadExcel('client-payments', exportColumns, filtered, 'Payments'); toast.success('Excel downloaded'); }}
            onPdf={() => downloadPDFTable('Client Payments', exportColumns, filtered, `${filtered.length} record(s) · Net received ${money(totals.received)}`)}
            onPrint={() => printTable('Client Payments', exportColumns, filtered)}
            disabled={!filtered.length}
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading payments…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <Th sortKey="payment_code" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Receipt</Th>
                  <Th sortKey="payment_date" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Date</Th>
                  <Th>Client / Event</Th>
                  <Th sortKey="type" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Type</Th>
                  <Th>Method</Th>
                  <Th sortKey="amount" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Amount</Th>
                  <Th sortKey="status" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Status</Th>
                  <th className="px-4 py-3 text-right text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((p) => (
                  <tr key={p.id} className="hover:bg-beige/70">
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{p.payment_code || '—'}<span className="block text-xs text-stone-400 font-normal">{p.reference || ''}</span></td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{fmtDate(p.payment_date)}</td>
                    <td className="px-4 py-3 text-stone-600">{p.client_name || '—'}<span className="block text-xs text-stone-400">{p._eventName || 'General'}</span></td>
                    <td className="px-4 py-3 text-stone-600 capitalize">{p.type}</td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{p.method}</td>
                    <td className={`px-4 py-3 font-semibold whitespace-nowrap ${p.type === 'refund' ? 'text-red-600' : 'text-ink'}`}>{p.type === 'refund' ? '−' : ''}{money(p.amount)}</td>
                    <td className="px-4 py-3"><Badge tone={toneFor('paymentStatus', p.status === 'completed' ? 'Paid' : p.status)}>{p.status}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <IconButton title="Download PDF receipt" onClick={() => downloadPaymentReceipt(p, p._eventName)}><FileText size={15} /></IconButton>
                        {p.type !== 'refund' && <IconButton title="Record a refund for this payment" onClick={() => openCreate({ event_id: p.event_id, type: 'refund' })}><RotateCcw size={15} /></IconButton>}
                        <IconButton title="Edit payment" onClick={() => openEdit(p)}><Pencil size={15} /></IconButton>
                        <IconButton title="Delete payment" danger onClick={() => setConfirmDelete(p)}><Trash2 size={15} /></IconButton>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="8"><EmptyState icon={Wallet} title="No payments found" message="Record an advance, installment or final payment to start tracking income."><button type="button" onClick={() => openCreate()} className="btn-primary"><Plus size={15} /> Record Payment</button></EmptyState></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.payment_code || 'Payment'}` : form.type === 'refund' ? 'Record Refund' : 'Record Client Payment'} onClose={() => setFormOpen(false)} size="2xl" footer={formFooter}>
        <form id="payment-form" onSubmit={submit}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Event">
              <select value={form.event_id} onChange={pickEvent} className="input-field">
                <option value="">General (no event)</option>
                {events.filter((e) => !e.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
              </select>
            </Field>
            <Field label="Client">
              <select value={form.client_id} onChange={(e) => { const c = clients.find((x) => x.id === e.target.value); setForm((f) => ({ ...f, client_id: e.target.value, client_name: c ? c.full_name : f.client_name })); }} className="input-field">
                <option value="">— Manual —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            </Field>
            <Field label="Client Name *">
              <input value={form.client_name} onChange={set('client_name')} className="input-field" required placeholder="Client name" />
            </Field>
            <Field label="Amount (PKR) *">
              <input type="number" min="0" step="0.01" value={form.amount} onChange={set('amount')} className="input-field" required placeholder="0.00" />
            </Field>
            {selectedEvent && form.type !== 'refund' && (
              <p className="sm:col-span-2 rounded-xl border border-champagne-200 bg-champagne-50 px-4 py-2.5 text-sm text-stone-600">
                Outstanding balance for <strong className="text-ink">{selectedEvent.name}</strong>: <strong className="text-rosegold-700">{money(selectedOutstanding)}</strong>
                {selectedOutstanding <= 0 ? ' — this event is fully paid.' : ''}
              </p>
            )}
            <Field label="Payment Date">
              <input type="date" value={form.payment_date} onChange={set('payment_date')} className="input-field" />
            </Field>
            <Field label="Type">
              <select value={form.type} onChange={set('type')} className="input-field">
                {TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
              </select>
            </Field>
            <Field label="Method">
              <select value={form.method} onChange={set('method')} className="input-field">
                {METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={set('status')} className="input-field">
                {['completed', 'pending', 'failed', 'refunded'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Reference / Cheque / Txn ID">
              <input value={form.reference} onChange={set('reference')} className="input-field" placeholder="Optional" />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <textarea rows={2} value={form.notes} onChange={set('notes')} className="input-field" placeholder="Payment notes…" />
            </Field>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Payment"
        message={`Permanently delete payment ${confirmDelete?.payment_code || ''} of ${money(confirmDelete?.amount || 0)}? Event balances will recalculate immediately.`}
        confirmLabel="Delete Payment"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

export default Payments;
