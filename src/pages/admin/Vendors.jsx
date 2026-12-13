import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, Truck, Star, Phone, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections } from '../../lib/store';
import { money, fmtDate, vendorSummary, toneFor } from '../../lib/finance';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, SearchBox, StatCard, Th, sortRows, nextSort,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 10;
const blankVendor = {
  vendor_name: '', company_name: '', contact_person: '', category: '', phone: '', email: '',
  address: '', bank_details: '', rating: 0, notes: '',
};

function Stars({ value, onChange }) {
  return (
    <div className="flex gap-1 pt-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange && onChange(n === value ? 0 : n)}
          className={onChange ? 'cursor-pointer' : 'cursor-default'}
        >
          <Star size={20} className={n <= value ? 'fill-champagne-400 text-champagne-500' : 'text-champagne-300'} />
        </button>
      ))}
      <span className="text-sm text-stone-400 ml-1">{value ? `${value}/5` : 'No rating'}</span>
    </div>
  );
}

const Vendors = () => {
  const { rows: vendors, loading, create, update, remove } = useCollection('vendors');
  const { data } = useCollections(['expenses', 'events']);
  const expenses = data.expenses || [];
  const events = data.events || [];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'vendor_name', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankVendor);
  const [saving, setSaving] = useState(false);
  const [viewVendor, setViewVendor] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const categories = useMemo(
    () => [...new Set(vendors.map((v) => v.category || v.service_type).filter(Boolean))],
    [vendors],
  );

  const enriched = useMemo(
    () => vendors.map((v) => ({ vendor: v, summary: vendorSummary(v, expenses) })),
    [vendors, expenses],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = enriched;
    if (categoryFilter !== 'All') list = list.filter((x) => (x.vendor.category || x.vendor.service_type) === categoryFilter);
    if (q) list = list.filter((x) => [x.vendor.vendor_name, x.vendor.company_name, x.vendor.contact_person, x.vendor.phone, x.vendor.email].some((v) => String(v || '').toLowerCase().includes(q)));
    const flat = list.map((x) => ({
      ...x.vendor,
      category: x.vendor.category || x.vendor.service_type || '',
      _paid: x.summary.totalPayments,
      _outstanding: x.summary.outstanding,
      _billed: x.summary.totalBilled,
    }));
    return sortRows(flat, sort);
  }, [enriched, search, categoryFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totals = useMemo(() => ({
    paid: enriched.reduce((s, x) => s + x.summary.totalPayments, 0),
    outstanding: enriched.reduce((s, x) => s + x.summary.outstanding, 0),
  }), [enriched]);

  const openCreate = () => { setEditing(null); setForm(blankVendor); setFormOpen(true); };
  const openEdit = (v) => {
    setEditing(v);
    setForm({
      vendor_name: v.vendor_name || '', company_name: v.company_name || '', contact_person: v.contact_person || '',
      category: v.category || v.service_type || '', phone: v.phone || '', email: v.email || '',
      address: v.address || '', bank_details: v.bank_details || '', rating: v.rating || 0, notes: v.notes || '',
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.vendor_name.trim() && !form.company_name.trim()) return toast.error('Vendor or company name is required');
    setSaving(true);
    try {
      const payload = { ...form, vendor_name: form.vendor_name.trim(), service_type: form.category };
      if (editing) await update(editing.id, payload);
      else await create(payload);
      toast.success(editing ? 'Vendor updated' : 'Vendor added');
      setFormOpen(false);
    } catch {
      toast.error('Could not save this vendor');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Vendor deleted');
      setConfirmDelete(null);
      setViewVendor(null);
    } catch {
      toast.error('Could not delete this vendor');
    } finally {
      setDeleting(false);
    }
  };

  const viewSummary = viewVendor ? vendorSummary(viewVendor, expenses) : null;

  const formFooter = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="vendor-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Vendor'}</button>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Vendors & Suppliers"
        subtitle="Vendor profiles, payment history and outstanding balances."
        actions={<button type="button" onClick={openCreate} className="btn-primary"><Plus size={16} /> Add Vendor</button>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 mb-5">
        <StatCard label="Total Vendors" value={vendors.length} icon={Truck} tone="gold" />
        <StatCard label="Paid to Vendors" value={money(totals.paid)} icon={Phone} tone="sage" sub="Approved expenses" />
        <StatCard label="Outstanding to Vendors" value={money(totals.outstanding)} icon={Truck} tone="rose" sub="Approved but unpaid" />
      </div>

      <div className="card p-4 mb-5">
        <div className="grid md:grid-cols-3 gap-3">
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search vendor, contact, phone…" className="md:col-span-2" />
          <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading vendors…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <Th sortKey="vendor_name" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Vendor</Th>
                  <Th sortKey="category" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Category</Th>
                  <Th>Contact</Th>
                  <Th sortKey="rating" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Rating</Th>
                  <Th sortKey="_paid" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Total Paid</Th>
                  <Th sortKey="_outstanding" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Outstanding</Th>
                  <th className="px-4 py-3 text-right text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((v) => (
                  <tr key={v.id} className="hover:bg-beige/70">
                    <td className="px-4 py-3">
                      <span className="font-medium text-ink block">{v.vendor_name || v.company_name}</span>
                      <span className="text-xs text-stone-400">{v.vendor_id || ''}{v.company_name && v.company_name !== v.vendor_name ? ` · ${v.company_name}` : ''}</span>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{v.category || '—'}</td>
                    <td className="px-4 py-3 text-stone-600">
                      <span className="flex items-center gap-1.5"><Phone size={13} className="text-stone-400" />{v.phone || '—'}</span>
                      <span className="flex items-center gap-1.5 mt-0.5"><Mail size={13} className="text-stone-400" />{v.email || '—'}</span>
                    </td>
                    <td className="px-4 py-3"><Stars value={v.rating || 0} /></td>
                    <td className="px-4 py-3 text-ink font-semibold">{money(v._paid)}</td>
                    <td className="px-4 py-3 font-medium text-rosegold-700">{v._outstanding > 0 ? money(v._outstanding) : '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <IconButton title="View vendor profile" onClick={() => setViewVendor(v)}><Eye size={15} /></IconButton>
                        <IconButton title="Edit vendor" onClick={() => openEdit(v)}><Pencil size={15} /></IconButton>
                        <IconButton title="Delete vendor" danger onClick={() => setConfirmDelete(v)}><Trash2 size={15} /></IconButton>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="7"><EmptyState icon={Truck} title="No vendors found" message="Add suppliers to track their payments and outstanding balances."><button type="button" onClick={openCreate} className="btn-primary"><Plus size={15} /> Add Vendor</button></EmptyState></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.vendor_name || editing.company_name}` : 'Add Vendor'} onClose={() => setFormOpen(false)} size="2xl" footer={formFooter}>
        <form id="vendor-form" onSubmit={submit}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Vendor Name *"><input value={form.vendor_name} onChange={set('vendor_name')} className="input-field" placeholder="e.g. Royal Caterers" required /></Field>
            <Field label="Business / Company Name"><input value={form.company_name} onChange={set('company_name')} className="input-field" /></Field>
            <Field label="Contact Person"><input value={form.contact_person} onChange={set('contact_person')} className="input-field" /></Field>
            <Field label="Vendor Category"><input value={form.category} onChange={set('category')} className="input-field" placeholder="Catering, Decor, Photography…" /></Field>
            <Field label="Phone"><input value={form.phone} onChange={set('phone')} className="input-field" /></Field>
            <Field label="Email"><input type="email" value={form.email} onChange={set('email')} className="input-field" /></Field>
            <Field label="Address" className="sm:col-span-2"><input value={form.address} onChange={set('address')} className="input-field" /></Field>
            <Field label="Bank Details"><input value={form.bank_details} onChange={set('bank_details')} className="input-field" placeholder="Bank · Account title · IBAN (last digits)" /></Field>
            <Field label="Rating"><Stars value={form.rating} onChange={(n) => setForm((f) => ({ ...f, rating: n }))} /></Field>
            <Field label="Notes" className="sm:col-span-2"><textarea rows={3} value={form.notes} onChange={set('notes')} className="input-field" placeholder="Terms, quality notes, agreement references…" /></Field>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewVendor)} title={viewVendor?.vendor_name || viewVendor?.company_name || 'Vendor'} subtitle={viewVendor?.category || viewVendor?.service_type} onClose={() => setViewVendor(null)} size="4xl"
        footer={viewVendor ? (<><button type="button" onClick={() => setViewVendor(null)} className="btn-secondary">Close</button><button type="button" onClick={() => openEdit(viewVendor)} className="btn-primary"><Pencil size={14} /> Edit Vendor</button></>) : null}>
        {viewVendor && viewSummary && (
          <div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <StatCard label="Total Billed (Approved)" value={money(viewSummary.totalBilled)} icon={Truck} tone="gold" />
              <StatCard label="Total Paid" value={money(viewSummary.totalPayments)} icon={Phone} tone="sage" />
              <StatCard label="Outstanding" value={money(viewSummary.outstanding)} icon={Truck} tone="rose" />
              <div className="card p-5"><p className="text-xs font-medium uppercase tracking-wider text-stone-500">Rating</p><div className="mt-2"><Stars value={viewVendor.rating || 0} /></div></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm mb-5">
              <p><span className="text-stone-400">Contact:</span> <span className="text-ink font-medium">{viewVendor.contact_person || '—'}</span></p>
              <p><span className="text-stone-400">Phone:</span> <span className="text-ink font-medium">{viewVendor.phone || '—'}</span></p>
              <p><span className="text-stone-400">Email:</span> <span className="text-ink font-medium">{viewVendor.email || '—'}</span></p>
              <p><span className="text-stone-400">Address:</span> <span className="text-ink font-medium">{viewVendor.address || '—'}</span></p>
              {viewVendor.bank_details && <p className="sm:col-span-2"><span className="text-stone-400">Bank:</span> <span className="text-ink font-medium">{viewVendor.bank_details}</span></p>}
            </div>
            {viewVendor.notes && <p className="rounded-xl border border-champagne-200 bg-champagne-50 px-4 py-3 text-sm text-stone-600 mb-5"><strong className="text-ink">Notes:</strong> {viewVendor.notes}</p>}
            <h3 className="font-playfair text-lg font-semibold text-ink mb-2.5">Expense & Payment History</h3>
            {viewSummary.expenses.length ? (
              <div className="rounded-2xl border border-champagne-200 overflow-hidden">
                <table className="w-full text-sm min-w-[560px]">
                  <thead className="bg-beige/70"><tr><th className={thCls}>Date</th><th className={thCls}>Event</th><th className={thCls}>Category</th><th className={thCls}>Final</th><th className={thCls}>Paid</th><th className={thCls}>Status</th></tr></thead>
                  <tbody className="divide-y divide-champagne-200">
                    {viewSummary.expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-beige/70">
                        <td className={tdCls}>{fmtDate(e.expense_date)}</td>
                        <td className={tdCls}>{events.find((ev) => ev.id === e.event_id)?.name || e.event_name || 'General'}</td>
                        <td className={tdCls}>{e.category}</td>
                        <td className={tdCls}>{money(e.final_amount ?? e.amount)}</td>
                        <td className={tdCls}>{money(e.amount_paid)}</td>
                        <td className={tdCls}><Badge tone={toneFor('approval', e.approval_status)}>{e.approval_status || 'approved'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-stone-500">No expenses recorded against this vendor yet. Link vendors from the Expenses module.</p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Vendor"
        message={`Permanently delete vendor “${confirmDelete?.vendor_name || confirmDelete?.company_name}”? Their past expense records will remain.`}
        confirmLabel="Delete Vendor"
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

export default Vendors;
