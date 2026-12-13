import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus, Eye, Pencil, Trash2, Check, X, Upload, Tags, Paperclip,
  Receipt, HandCoins, Clock3, Calculator, Rows3,
} from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useCollection, useCollections, fileToDataUrl } from '../../lib/store';
import {
  expenseCalc, normalizeExpense, money, fmtDate, toNum, toneFor,
  expensesByCategory, round2, todayISO,
} from '../../lib/finance';
import { downloadCSV, downloadExcel, downloadPDFTable, printTable } from '../../lib/exporters';
import { usePermissions } from '../../lib/permissions';
import { useAuth } from '../../contexts/AuthContext';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, ExportButtons, SearchBox, Th, sortRows, nextSort, StatCard,
} from '../../components/admin/AdminUI';

const METHODS = ['Cash', 'Bank Transfer', 'Credit/Debit Card', 'Online Payment', 'Other'];
const PAGE_SIZE = 10;
const PIE_COLORS = ['#B98F3E', '#B76E79', '#8FA382', '#DCC088', '#CE7E8C', '#71855F', '#CBA45F', '#A65A66'];

const blankExpense = {
  event_id: '', expense_date: todayISO(), category: 'Miscellaneous', subcategory: '',
  description: '', vendor_id: '', vendor_name: '', vendor_contact: '',
  quantity: 1, unit: 'unit', unit_price: '', discount: '', tax: '',
  amount_paid: '', payment_method: 'Cash', receipt_url: '', notes: '',
  approval_status: 'pending',
};

const exportColumns = [
  { key: 'expense_code', label: 'Expense ID' },
  { key: (r) => fmtDate(r.expense_date), label: 'Date' },
  { key: (r) => r.event_name || 'General', label: 'Event' },
  { key: 'category', label: 'Category' },
  { key: 'description', label: 'Description' },
  { key: 'vendor_name', label: 'Vendor' },
  { key: 'quantity', label: 'Qty' },
  { key: 'unit_price', label: 'Unit Price' },
  { key: (r) => r.final_amount ?? r.amount, label: 'Final Amount' },
  { key: 'amount_paid', label: 'Paid' },
  { key: (r) => round2((r.final_amount ?? r.amount ?? 0) - (r.amount_paid || 0)), label: 'Remaining' },
  { key: 'payment_method', label: 'Method' },
  { key: 'payment_status', label: 'Payment Status' },
  { key: 'approval_status', label: 'Approval' },
];

function CalcPreview({ form }) {
  const calc = expenseCalc(form);
  const box = 'rounded-xl border border-champagne-200 bg-champagne-50/70 px-3.5 py-2.5 text-center';
  return (
    <div className="grid grid-cols-3 gap-3">
      <div className={box}>
        <p className="text-[11px] uppercase tracking-wide text-stone-500">Total (Qty × Price)</p>
        <p className="font-playfair text-lg font-semibold text-ink">{money(calc.total_amount)}</p>
      </div>
      <div className={box}>
        <p className="text-[11px] uppercase tracking-wide text-stone-500">Final (−Disc +Tax)</p>
        <p className="font-playfair text-lg font-semibold text-rosegold-700">{money(calc.final_amount)}</p>
      </div>
      <div className={box}>
        <p className="text-[11px] uppercase tracking-wide text-stone-500">Remaining</p>
        <p className="font-playfair text-lg font-semibold text-ink">{money(calc.remaining_amount)}</p>
        <p className="text-[11px] text-stone-400 capitalize">{calc.payment_status}</p>
      </div>
    </div>
  );
}

const Expenses = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { can, role } = usePermissions();
  const actorName = user?.user_metadata?.full_name || user?.email || role;

  const { rows: expenses, loading, create, update, remove, bulkCreate } = useCollection('expenses');
  const { rows: categories, create: createCategory, update: updateCategory, remove: removeCategory } = useCollection('expense_categories');
  const { data } = useCollections(['events', 'vendors']);
  const events = data.events || [];
  const vendors = data.vendors || [];

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState(searchParams.get('event') || 'All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [payFilter, setPayFilter] = useState('All');
  const [approvalFilter, setApprovalFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'expense_date', dir: 'desc' });
  const [selected, setSelected] = useState(new Set());

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankExpense);
  const [saving, setSaving] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkHead, setBulkHead] = useState({ event_id: '', expense_date: todayISO(), vendor_name: '', payment_method: 'Cash', approval_status: 'pending' });
  const [bulkRows, setBulkRows] = useState(() => [0, 1, 2].map(() => ({ category: 'Miscellaneous', subcategory: '', description: '', quantity: 1, unit: 'unit', unit_price: '', discount: '', tax: '', amount_paid: '' })));

  const [viewRow, setViewRow] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectNotes, setRejectNotes] = useState('');

  const [catOpen, setCatOpen] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', subcategories: '' });
  const [catEdits, setCatEdits] = useState({});

  const categoryNames = useMemo(() => categories.map((c) => c.name), [categories]);
  const subcategoriesFor = (catName) => categories.find((c) => c.name === catName)?.subcategories || [];
  const eventNameOf = (e) => e.event_name || events.find((ev) => ev.id === e.event_id)?.name || '';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = expenses.map((e) => normalizeExpense({ ...e, event_name: eventNameOf(e) }));
    if (eventFilter !== 'All') list = list.filter((e) => e.event_id === eventFilter);
    if (categoryFilter !== 'All') list = list.filter((e) => e.category === categoryFilter);
    if (payFilter !== 'All') list = list.filter((e) => e.payment_status === payFilter);
    if (approvalFilter !== 'All') list = list.filter((e) => (e.approval_status || 'approved') === approvalFilter);
    if (dateFrom) list = list.filter((e) => String(e.expense_date || '').slice(0, 10) >= dateFrom);
    if (dateTo) list = list.filter((e) => String(e.expense_date || '').slice(0, 10) <= dateTo);
    if (q) {
      list = list.filter((e) =>
        [e.expense_code, e.expense_id, e.description, e.category, e.vendor_name, e.event_name]
          .some((v) => String(v || '').toLowerCase().includes(q)));
    }
    return sortRows(list, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses, search, eventFilter, categoryFilter, payFilter, approvalFilter, dateFrom, dateTo, sort, data.events]);

  const totals = useMemo(() => {
    const approved = filtered.filter((e) => e.approval_status === 'approved');
    const pending = filtered.filter((e) => e.approval_status === 'pending');
    const total = approved.reduce((s, e) => s + e.final_amount, 0);
    const paid = approved.reduce((s, e) => s + e.amount_paid, 0);
    return {
      total: round2(total),
      paid: round2(paid),
      outstanding: round2(total - paid),
      pendingCount: pending.length,
      pendingAmount: round2(pending.reduce((s, e) => s + e.final_amount, 0)),
    };
  }, [filtered]);

  const pieData = useMemo(() => expensesByCategory(filtered), [filtered]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedRows = filtered.filter((e) => selected.has(e.id));
  const exportRows = selectedRows.length ? selectedRows : filtered;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...blankExpense,
      event_id: eventFilter !== 'All' ? eventFilter : '',
      expense_date: todayISO(),
      approval_status: can('approve_expenses') ? 'approved' : 'pending',
    });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      event_id: row.event_id || '', expense_date: row.expense_date ? String(row.expense_date).slice(0, 10) : todayISO(),
      category: row.category || 'Miscellaneous', subcategory: row.subcategory || '',
      description: row.description || '', vendor_id: row.vendor_id || '', vendor_name: row.vendor_name || '',
      vendor_contact: row.vendor_contact || '', quantity: row.quantity ?? 1, unit: row.unit || 'unit',
      unit_price: row.unit_price ?? '', discount: row.discount ?? '', tax: row.tax ?? '',
      amount_paid: row.amount_paid ?? '', payment_method: row.payment_method || 'Cash',
      receipt_url: row.receipt_url || '', notes: row.notes || '', approval_status: row.approval_status || 'approved',
    });
    setFormOpen(true);
  };

  const pickVendor = (e) => {
    const vendorId = e.target.value;
    const vendor = vendors.find((v) => v.id === vendorId);
    setForm((f) => ({
      ...f,
      vendor_id: vendorId,
      vendor_name: vendor ? (vendor.vendor_name || vendor.company_name || f.vendor_name) : f.vendor_name,
      vendor_contact: vendor ? (vendor.phone || f.vendor_contact) : f.vendor_contact,
    }));
  };

  const onReceipt = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await fileToDataUrl(file);
    setForm((f) => ({ ...f, receipt_url: url }));
    toast.success(`Receipt “${file.name}” attached`);
  };

  const buildPayload = () => {
    const ev = events.find((x) => x.id === form.event_id);
    const calc = expenseCalc(form);
    return {
      event_id: form.event_id || null,
      event_name: ev ? ev.name : '',
      expense_date: form.expense_date || todayISO(),
      category: form.category,
      subcategory: form.subcategory,
      description: form.description,
      vendor_id: form.vendor_id || null,
      vendor_name: form.vendor_name,
      vendor_contact: form.vendor_contact,
      quantity: toNum(form.quantity ?? 1),
      unit: form.unit || 'unit',
      unit_price: toNum(form.unit_price),
      discount: toNum(form.discount),
      tax: toNum(form.tax),
      amount_paid: toNum(form.amount_paid),
      ...calc,
      payment_method: form.payment_method,
      receipt_url: form.receipt_url,
      notes: form.notes,
      approval_status: can('approve_expenses') ? form.approval_status : (editing ? editing.approval_status : 'pending'),
    };
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (toNum(form.quantity) < 0 || toNum(form.unit_price) < 0) return toast.error('Quantity and unit price cannot be negative');
    const calc = expenseCalc(form);
    if (toNum(form.discount) > calc.total_amount) return toast.error('Discount cannot exceed the total amount');
    if (toNum(form.amount_paid) > calc.final_amount) return toast.error('Amount paid cannot exceed the final expense amount');
    setSaving(true);
    try {
      if (editing) {
        await update(editing.id, buildPayload());
        toast.success('Expense updated');
      } else {
        await create({ ...buildPayload(), added_by: actorName });
        toast.success('Expense recorded');
      }
      setFormOpen(false);
    } catch {
      toast.error('Could not save this expense');
    } finally {
      setSaving(false);
    }
  };

  const submitBulk = async (e) => {
    e.preventDefault();
    const ev = events.find((x) => x.id === bulkHead.event_id);
    const rows = bulkRows
      .filter((r) => r.description.trim() || toNum(r.unit_price) > 0)
      .map((r) => {
        const calc = expenseCalc(r);
        return {
          event_id: bulkHead.event_id || null,
          event_name: ev ? ev.name : '',
          expense_date: bulkHead.expense_date || todayISO(),
          category: r.category,
          subcategory: r.subcategory,
          description: r.description,
          vendor_name: bulkHead.vendor_name,
          quantity: toNum(r.quantity ?? 1),
          unit: r.unit || 'unit',
          unit_price: toNum(r.unit_price),
          discount: toNum(r.discount),
          tax: toNum(r.tax),
          amount_paid: toNum(r.amount_paid),
          ...calc,
          payment_method: bulkHead.payment_method,
          approval_status: can('approve_expenses') ? bulkHead.approval_status : 'pending',
          added_by: actorName,
        };
      });
    if (!rows.length) return toast.error('Add at least one expense row first');
    setSaving(true);
    try {
      await bulkCreate(rows);
      toast.success(`${rows.length} expenses recorded`);
      setBulkOpen(false);
      setBulkRows([0, 1, 2].map(() => ({ category: 'Miscellaneous', subcategory: '', description: '', quantity: 1, unit: 'unit', unit_price: '', discount: '', tax: '', amount_paid: '' })));
    } catch {
      toast.error('Bulk entry failed');
    } finally {
      setSaving(false);
    }
  };

  const approve = async (row) => {
    await update(row.id, {
      approval_status: 'approved',
      approved_by: actorName,
      approval_date: new Date().toISOString(),
      rejection_reason: '',
    });
    toast.success('Expense approved');
    if (viewRow?.id === row.id) setViewRow((v) => ({ ...v, approval_status: 'approved', approved_by: actorName }));
  };

  const reject = async () => {
    if (!rejectRow) return;
    if (!rejectReason.trim()) return toast.error('A rejection reason is required');
    await update(rejectRow.id, {
      approval_status: 'rejected',
      approved_by: actorName,
      approval_date: new Date().toISOString(),
      rejection_reason: rejectReason.trim(),
      approval_notes: rejectNotes.trim(),
    });
    toast.success('Expense rejected');
    setRejectRow(null);
    setRejectReason('');
    setRejectNotes('');
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Expense deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this expense');
    } finally {
      setDeleting(false);
    }
  };

  const bulkDelete = async () => {
    if (!can('delete_financials')) return toast.error('Only Super Admin / Admin can delete financial records');
    if (!selected.size) return;
    if (!window.confirm(`Delete ${selected.size} selected expense(s)? This cannot be undone.`)) return;
    for (const id of selected) await remove(id);
    setSelected(new Set());
    toast.success('Selected expenses deleted');
  };

  const toggleSelect = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const toggleSelectPage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      const all = pageRows.every((r) => next.has(r.id));
      pageRows.forEach((r) => (all ? next.delete(r.id) : next.add(r.id)));
      return next;
    });
  };

  const inlineUpdate = (row, patch) => update(row.id, { ...normalizeExpense({ ...row, ...patch }) });

  const doExportCsv = () => { downloadCSV('expenses', exportColumns, exportRows); toast.success(`CSV exported (${exportRows.length} rows)`); };
  const doExportExcel = async () => { await downloadExcel('expenses', exportColumns, exportRows, 'Expenses'); toast.success('Excel file downloaded'); };
  const doExportPdf = () => { downloadPDFTable('Expense Sheet', exportColumns, exportRows, `${exportRows.length} record(s) · Total ${money(totals.total)} · Paid ${money(totals.paid)} · Outstanding ${money(totals.outstanding)}`); };
  const doPrint = () => printTable(
    'Expense Sheet',
    exportColumns,
    exportRows,
    `<tr><td colspan="8">Totals (approved)</td><td>${money(totals.total)}</td><td>${money(totals.paid)}</td><td>${money(totals.outstanding)}</td><td colspan="3"></td></tr>`,
  );

  const saveCategory = async (cat) => {
    const edit = catEdits[cat.id];
    if (!edit) return;
    await updateCategory(cat.id, {
      name: edit.name || cat.name,
      subcategories: String(edit.subcategories ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    });
    toast.success('Category updated');
  };

  const addCategory = async () => {
    if (!newCat.name.trim()) return toast.error('Category name is required');
    await createCategory({
      name: newCat.name.trim(),
      subcategories: newCat.subcategories.split(',').map((s) => s.trim()).filter(Boolean),
      is_predefined: false,
    });
    setNewCat({ name: '', subcategories: '' });
    toast.success('Custom category added');
  };

  const formFooter = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="expense-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Record Expense'}</button>
    </>
  );

  const renderExpenseFields = () => (
    <div className="space-y-4">
      <CalcPreview form={form} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Field label="Event">
          <select value={form.event_id} onChange={set('event_id')} className="input-field">
            <option value="">General / No event</option>
            {events.filter((e) => !e.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
          </select>
        </Field>
        <Field label="Expense Date *">
          <input type="date" value={form.expense_date} onChange={set('expense_date')} className="input-field" required />
        </Field>
        <Field label="Category *">
          <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value, subcategory: '' }))} className="input-field">
            {categoryNames.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Subcategory">
          <input list="exp-subcats" value={form.subcategory} onChange={set('subcategory')} className="input-field" placeholder="Optional" />
          <datalist id="exp-subcats">
            {subcategoriesFor(form.category).map((s) => <option key={s} value={s} />)}
          </datalist>
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <input value={form.description} onChange={set('description')} className="input-field" placeholder="e.g. Main course catering for 400 guests" />
        </Field>
        <Field label="Vendor / Supplier">
          <select value={form.vendor_id} onChange={pickVendor} className="input-field">
            <option value="">— Type manually below —</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.vendor_name || v.company_name}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <Field label="Vendor Name">
            <input value={form.vendor_name} onChange={set('vendor_name')} className="input-field" placeholder="Supplier name" />
          </Field>
          <Field label="Vendor Contact">
            <input value={form.vendor_contact} onChange={set('vendor_contact')} className="input-field" placeholder="Phone / email" />
          </Field>
        </div>
        <Field label="Quantity *">
          <input type="number" min="0" step="any" value={form.quantity} onChange={set('quantity')} className="input-field" />
        </Field>
        <Field label="Unit">
          <input value={form.unit} onChange={set('unit')} className="input-field" placeholder="pcs / plates / hours" />
        </Field>
        <Field label="Unit Price (PKR) *">
          <input type="number" min="0" step="0.01" value={form.unit_price} onChange={set('unit_price')} className="input-field" placeholder="0.00" />
        </Field>
        <Field label="Discount (PKR)">
          <input type="number" min="0" step="0.01" value={form.discount} onChange={set('discount')} className="input-field" placeholder="0" />
        </Field>
        <Field label="Tax (PKR)">
          <input type="number" min="0" step="0.01" value={form.tax} onChange={set('tax')} className="input-field" placeholder="0" />
        </Field>
        <Field label="Amount Paid (PKR) now">
          <input type="number" min="0" step="0.01" value={form.amount_paid} onChange={set('amount_paid')} className="input-field" placeholder="0" />
        </Field>
        <Field label="Payment Method">
          <select value={form.payment_method} onChange={set('payment_method')} className="input-field">
            {METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        {can('approve_expenses') ? (
          <Field label="Approval Status">
            <select value={form.approval_status} onChange={set('approval_status')} className="input-field">
              <option value="pending">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </Field>
        ) : (
          <Field label="Approval Status" hint="New expenses await admin approval">
            <input value="Pending Approval" readOnly className="input-field bg-beige/60" />
          </Field>
        )}
        <Field label="Receipt / Invoice" hint={form.receipt_url ? 'Attached — choose a file to replace' : 'Upload invoice photo or PDF'}>
          <label className="btn-secondary w-full cursor-pointer">
            <Upload size={15} /> {form.receipt_url ? 'Replace Receipt' : 'Upload Receipt'}
            <input type="file" accept="image/*,.pdf" className="hidden" onChange={onReceipt} />
          </label>
        </Field>
        <Field label="Notes" className="sm:col-span-2 lg:col-span-3">
          <textarea rows={2} value={form.notes} onChange={set('notes')} className="input-field" placeholder="Internal expense notes…" />
        </Field>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Expense Management"
        subtitle="Professional expense sheet — record, approve, track and export every cost."
        actions={
          <>
            <button type="button" onClick={() => setCatOpen(true)} className="btn-secondary"><Tags size={15} /> Categories</button>
            <button type="button" onClick={() => setBulkOpen(true)} className="btn-secondary"><Rows3 size={15} /> Bulk Entry</button>
            <button type="button" onClick={openCreate} className="btn-primary"><Plus size={16} /> Add Expense</button>
          </>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Total Expenses (Approved)" value={money(totals.total)} icon={Receipt} tone="rose" />
        <StatCard label="Paid to Vendors" value={money(totals.paid)} icon={HandCoins} tone="sage" />
        <StatCard label="Outstanding" value={money(totals.outstanding)} icon={Calculator} tone="gold" />
        <StatCard label="Pending Approval" value={money(totals.pendingAmount)} sub={`${totals.pendingCount} expense(s)`} icon={Clock3} tone="blush" />
      </div>

      <div className="card p-4 mb-5">
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search ID, description, vendor, event…" />
          <select value={eventFilter} onChange={(e) => { setEventFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Events</option>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
          </select>
          <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Categories</option>
            {categoryNames.map((c) => <option key={c}>{c}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select value={payFilter} onChange={(e) => { setPayFilter(e.target.value); setPage(1); }} className="input-field">
              <option value="All">Any Payment</option><option>Paid</option><option>Partial</option><option>Unpaid</option>
            </select>
            <select value={approvalFilter} onChange={(e) => { setApprovalFilter(e.target.value); setPage(1); }} className="input-field">
              <option value="All">Any Approval</option>
              <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
            </select>
          </div>
          <Field label="From"><input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className="input-field" /></Field>
          <Field label="To"><input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className="input-field" /></Field>
          <div className="xl:col-span-2 flex items-end gap-2 flex-wrap">
            <ExportButtons onCsv={doExportCsv} onExcel={doExportExcel} onPdf={doExportPdf} onPrint={doPrint} disabled={!filtered.length} />
            {selected.size > 0 && (
              <span className="inline-flex items-center gap-2">
                <Badge tone="bg-champagne-100 text-champagne-700">{selected.size} selected</Badge>
                <button type="button" onClick={bulkDelete} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-full border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 transition-colors">
                  <Trash2 size={14} /> Delete Selected
                </button>
                <button type="button" onClick={() => setSelected(new Set())} className="text-xs font-medium text-stone-500 hover:text-rosegold-600">Clear</button>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid xl:grid-cols-3 gap-5 mb-5">
        <div className="card p-5 xl:col-span-1">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-1">Expenses by Category</h3>
          <p className="text-xs text-stone-500 mb-2">Approved, within current filters</p>
          {pieData.length ? (
            <>
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2}>
                    {pieData.map((d, i) => <Cell key={d.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#FFFBF5', border: '1px solid #EAD9B0', borderRadius: 12, fontSize: 13 }} formatter={(v) => money(v)} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="space-y-1.5 mt-1">
                {pieData.slice(0, 5).map((c, i) => (
                  <li key={c.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-stone-600 truncate"><span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />{c.name}</span>
                    <span className="font-medium text-ink shrink-0">{money(c.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-stone-500 py-8 text-center">No approved expenses in this view.</p>
          )}
        </div>

        <div className="card overflow-hidden xl:col-span-2">
          <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-beige/70 border-b border-champagne-200 sticky top-0">
                <tr>
                  <Th>Expense ID</Th>
                  <Th sortKey="expense_date" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Date</Th>
                  <Th sortKey="category" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Category</Th>
                  <Th sortKey="vendor_name" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Vendor</Th>
                  <Th sortKey="final_amount" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Final</Th>
                  <Th>Paid vs Unpaid</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {filtered.length ? filtered.slice(0, 30).map((e) => {
                  const pct = e.final_amount > 0 ? Math.min(100, Math.round((e.amount_paid / e.final_amount) * 100)) : 0;
                  return (
                    <tr key={e.id} className="hover:bg-beige/70">
                      <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">{e.expense_code || e.expense_id}<span className="block text-xs text-stone-400 font-normal">{e.event_name || 'General'}</span></td>
                      <td className="px-4 py-2.5 text-stone-600 whitespace-nowrap">{fmtDate(e.expense_date)}</td>
                      <td className="px-4 py-2.5 text-stone-600">{e.category}<span className="block text-xs text-stone-400">{e.description}</span></td>
                      <td className="px-4 py-2.5 text-stone-600 whitespace-nowrap">{e.vendor_name || '—'}</td>
                      <td className="px-4 py-2.5 text-ink font-medium whitespace-nowrap">{money(e.final_amount)}</td>
                      <td className="px-4 py-2.5 min-w-[130px]">
                        <div className="h-2 rounded-full bg-beige overflow-hidden mb-1"><div className="h-full bg-sage-500 rounded-full" style={{ width: `${pct}%` }} /></div>
                        <span className="text-xs text-stone-500">{money(e.amount_paid)} paid · {money(e.remaining_amount)} due</span>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan="6" className="px-4 py-10 text-center text-stone-500">No expenses match these filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading expense sheet…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[1180px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <th className="px-3.5 py-3 w-10">
                    <input type="checkbox" aria-label="Select page" checked={pageRows.length > 0 && pageRows.every((r) => selected.has(r.id))} onChange={toggleSelectPage} className="accent-[#B76E79] h-4 w-4" />
                  </th>
                  <Th sortKey="expense_code" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Expense ID</Th>
                  <Th sortKey="expense_date" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Date</Th>
                  <Th>Event</Th>
                  <Th sortKey="category" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Category</Th>
                  <Th>Description</Th>
                  <Th>Vendor</Th>
                  <Th sortKey="quantity" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Qty</Th>
                  <Th sortKey="unit_price" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Unit Price</Th>
                  <Th sortKey="final_amount" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Total</Th>
                  <Th sortKey="amount_paid" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Paid</Th>
                  <Th sortKey="remaining_amount" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Remaining</Th>
                  <Th>Method</Th>
                  <Th>Status</Th>
                  <Th>Approval</Th>
                  <Th>Receipt</Th>
                  <th className="px-4 py-3 text-right text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((e) => (
                  <tr key={e.id} className={`hover:bg-beige/70 ${selected.has(e.id) ? 'bg-champagne-50' : ''}`}>
                    <td className="px-3.5 py-3">
                      <input type="checkbox" aria-label={`Select ${e.expense_code}`} checked={selected.has(e.id)} onChange={() => toggleSelect(e.id)} className="accent-[#B76E79] h-4 w-4" />
                    </td>
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{e.expense_code || e.expense_id}</td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{fmtDate(e.expense_date)}</td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{e.event_name || 'General'}</td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{e.category}{e.subcategory ? <span className="block text-xs text-stone-400">{e.subcategory}</span> : null}</td>
                    <td className="px-4 py-3 text-stone-600 max-w-[180px] truncate" title={e.description}>{e.description || '—'}</td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{e.vendor_name || '—'}</td>
                    <td className="px-4 py-3 text-stone-600">{e.quantity} {e.unit}</td>
                    <td className="px-4 py-3 text-stone-600 whitespace-nowrap">{money(e.unit_price)}</td>
                    <td className="px-4 py-3 font-semibold text-ink whitespace-nowrap">{money(e.final_amount)}</td>
                    <td className="px-4 py-3">
                      <input
                        key={`${e.id}-${e.amount_paid}`}
                        type="number" min="0" step="0.01" defaultValue={e.amount_paid || ''}
                        aria-label="Amount paid"
                        onBlur={(ev) => {
                          const v = toNum(ev.target.value);
                          if (v !== e.amount_paid) inlineUpdate(e, { amount_paid: v });
                        }}
                        className="w-24 input-field !py-1.5 !px-2.5 text-right"
                      />
                    </td>
                    <td className="px-4 py-3 font-medium text-rosegold-700 whitespace-nowrap">{money(e.remaining_amount)}</td>
                    <td className="px-4 py-3">
                      <select
                        value={e.payment_method}
                        aria-label="Payment method"
                        onChange={(ev) => inlineUpdate(e, { payment_method: ev.target.value })}
                        className="input-field !py-1.5 !px-2.5 w-[118px]"
                      >
                        {METHODS.map((m) => <option key={m}>{m}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3"><Badge tone={toneFor('paymentStatus', e.payment_status)}>{e.payment_status}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={toneFor('approval', e.approval_status)}>{e.approval_status_display || ((e.approval_status || 'approved')).replace(/^./, (c) => c.toUpperCase())}</Badge></td>
                    <td className="px-4 py-3">
                      {e.receipt_url ? (
                        <a href={e.receipt_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-rosegold-600 hover:text-rosegold-700 text-xs font-medium"><Paperclip size={14} /> View</a>
                      ) : (
                        <span className="text-xs text-stone-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <IconButton title="View expense" onClick={() => setViewRow(e)}><Eye size={15} /></IconButton>
                        <IconButton title="Edit expense" onClick={() => openEdit(e)}><Pencil size={15} /></IconButton>
                        {can('approve_expenses') && e.approval_status === 'pending' && (
                          <>
                            <IconButton title="Approve expense" onClick={() => approve(e)}><Check size={15} /></IconButton>
                            <IconButton title="Reject expense" danger onClick={() => { setRejectRow(e); setRejectReason(''); setRejectNotes(''); }}><X size={15} /></IconButton>
                          </>
                        )}
                        <IconButton title="Delete expense" danger onClick={() => setConfirmDelete(e)}><Trash2 size={15} /></IconButton>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="17"><EmptyState icon={Receipt} title="No expenses found" message="Try different filters, or record your first expense."><button type="button" onClick={openCreate} className="btn-primary"><Plus size={15} /> Add Expense</button></EmptyState></td></tr>
                )}
              </tbody>
              {pageRows.length > 0 && (
                <tfoot>
                  <tr className="bg-champagne-50 border-t-2 border-champagne-300 font-semibold text-ink">
                    <td colSpan="9" className="px-4 py-3 text-right text-xs uppercase tracking-wide text-stone-500">Page totals</td>
                    <td className="px-4 py-3">{money(pageRows.reduce((s, e) => s + e.final_amount, 0))}</td>
                    <td className="px-4 py-3">{money(pageRows.reduce((s, e) => s + e.amount_paid, 0))}</td>
                    <td className="px-4 py-3 text-rosegold-700">{money(pageRows.reduce((s, e) => s + e.remaining_amount, 0))}</td>
                    <td colSpan="5" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.expense_code || 'Expense'}` : 'Add Expense'} subtitle={editing ? 'Amounts recalculate automatically' : 'Code generated automatically · totals calculated live'} onClose={() => setFormOpen(false)} size="4xl" footer={formFooter}>
        <form id="expense-form" onSubmit={submitForm}>{renderExpenseFields()}</form>
      </Modal>

      <Modal open={bulkOpen} title="Bulk Expense Entry" subtitle="Shared header values apply to every row" onClose={() => setBulkOpen(false)} size="6xl"
        footer={
          <>
            <button type="button" onClick={() => setBulkOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
            <button type="button" onClick={submitBulk} className="btn-primary" disabled={saving}>{saving ? 'Saving…' : `Record ${bulkRows.filter((r) => r.description.trim() || toNum(r.unit_price) > 0).length} Expenses`}</button>
          </>
        }>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <Field label="Event">
            <select value={bulkHead.event_id} onChange={(e) => setBulkHead((h) => ({ ...h, event_id: e.target.value }))} className="input-field">
              <option value="">General / No event</option>
              {events.filter((x) => !x.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" value={bulkHead.expense_date} onChange={(e) => setBulkHead((h) => ({ ...h, expense_date: e.target.value }))} className="input-field" /></Field>
          <Field label="Vendor (all rows)"><input value={bulkHead.vendor_name} onChange={(e) => setBulkHead((h) => ({ ...h, vendor_name: e.target.value }))} className="input-field" placeholder="Supplier name" /></Field>
          <Field label="Payment Method">
            <select value={bulkHead.payment_method} onChange={(e) => setBulkHead((h) => ({ ...h, payment_method: e.target.value }))} className="input-field">
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-champagne-200">
          <table className="w-full text-sm min-w-[760px]">
            <thead className="bg-beige/70">
              <tr>
                {['Category', 'Description', 'Qty', 'Unit', 'Unit Price', 'Discount', 'Tax', 'Paid'].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-stone-500 whitespace-nowrap">{h}</th>
                ))}
                <th className="px-3 py-2.5 w-10" aria-label="Remove row" />
              </tr>
            </thead>
            <tbody className="divide-y divide-champagne-200">
              {bulkRows.map((row, i) => (
                <tr key={i}>
                  <td className="px-2 py-2">
                    <select value={row.category} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, category: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[150px]">
                      {categoryNames.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </td>
                  <td className="px-2 py-2"><input value={row.description} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, description: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 min-w-[170px]" placeholder="Description" /></td>
                  <td className="px-2 py-2"><input type="number" min="0" step="any" value={row.quantity} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, quantity: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[72px]" /></td>
                  <td className="px-2 py-2"><input value={row.unit} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, unit: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[76px]" /></td>
                  <td className="px-2 py-2"><input type="number" min="0" step="0.01" value={row.unit_price} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, unit_price: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[104px]" placeholder="0.00" /></td>
                  <td className="px-2 py-2"><input type="number" min="0" step="0.01" value={row.discount} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, discount: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[84px]" placeholder="0" /></td>
                  <td className="px-2 py-2"><input type="number" min="0" step="0.01" value={row.tax} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, tax: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[84px]" placeholder="0" /></td>
                  <td className="px-2 py-2"><input type="number" min="0" step="0.01" value={row.amount_paid} onChange={(e) => setBulkRows((rows) => rows.map((r, j) => (j === i ? { ...r, amount_paid: e.target.value } : r)))} className="input-field !py-1.5 !px-2.5 w-[96px]" placeholder="0" /></td>
                  <td className="px-2 py-2 text-right">
                    <button type="button" aria-label="Remove row" onClick={() => setBulkRows((rows) => rows.filter((_, j) => j !== i))} className="text-red-500 hover:text-red-700"><X size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" onClick={() => setBulkRows((rows) => [...rows, { category: 'Miscellaneous', subcategory: '', description: '', quantity: 1, unit: 'unit', unit_price: '', discount: '', tax: '', amount_paid: '' }])} className="btn-secondary mt-4 !py-2"><Plus size={14} /> Add Row</button>
      </Modal>

      <Modal open={Boolean(viewRow)} title={viewRow ? `Expense ${viewRow.expense_code || viewRow.expense_id}` : ''} onClose={() => setViewRow(null)} size="2xl"
        footer={
          viewRow ? (
            <>
              <button type="button" onClick={() => setViewRow(null)} className="btn-secondary">Close</button>
              <button type="button" onClick={() => { setViewRow(null); openEdit(viewRow); }} className="btn-primary"><Pencil size={14} /> Edit</button>
              {can('approve_expenses') && viewRow.approval_status === 'pending' && (
                <>
                  <button type="button" onClick={() => approve(viewRow)} className="inline-flex items-center gap-1.5 px-6 py-3 text-sm font-semibold text-white bg-sage-600 hover:bg-sage-700 rounded-full transition-colors"><Check size={15} /> Approve</button>
                  <button type="button" onClick={() => { setRejectRow(viewRow); }} className="inline-flex items-center gap-1.5 px-6 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-full transition-colors"><X size={15} /> Reject</button>
                </>
              )}
            </>
          ) : null
        }>
        {viewRow && (
          <div>
            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              {[
                ['Date', fmtDate(viewRow.expense_date)],
                ['Event', viewRow.event_name || 'General'],
                ['Category', `${viewRow.category}${viewRow.subcategory ? ` · ${viewRow.subcategory}` : ''}`],
                ['Description', viewRow.description || '—'],
                ['Vendor', `${viewRow.vendor_name || '—'}${viewRow.vendor_contact ? ` (${viewRow.vendor_contact})` : ''}`],
                ['Quantity', `${viewRow.quantity} ${viewRow.unit}`],
                ['Unit Price', money(viewRow.unit_price)],
                ['Total (Qty × Price)', money(viewRow.total_amount)],
                ['Discount / Tax', `${money(viewRow.discount)} / ${money(viewRow.tax)}`],
                ['Final Amount', money(viewRow.final_amount)],
                ['Paid', money(viewRow.amount_paid)],
                ['Remaining', money(viewRow.remaining_amount)],
                ['Payment Method', viewRow.payment_method],
                ['Payment Status', viewRow.payment_status],
                ['Approval', viewRow.approval_status],
                ['Added By', viewRow.added_by || '—'],
                ['Approved By', viewRow.approved_by || '—'],
                ['Approval Date', viewRow.approval_date ? fmtDate(viewRow.approval_date) : '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-champagne-200/70 pb-2">
                  <dt className="text-stone-500">{k}</dt>
                  <dd className="font-medium text-ink text-right">{v}</dd>
                </div>
              ))}
            </dl>
            {viewRow.rejection_reason && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <strong>Rejection reason:</strong> {viewRow.rejection_reason}
                {viewRow.approval_notes ? <span className="block mt-1">{viewRow.approval_notes}</span> : null}
              </div>
            )}
            {viewRow.receipt_url && (
              <a href={viewRow.receipt_url} target="_blank" rel="noreferrer" className="btn-secondary mt-4"><Paperclip size={14} /> Open Receipt / Invoice</a>
            )}
            {viewRow.notes && <p className="mt-4 text-sm text-stone-600 leading-relaxed"><strong className="text-ink">Notes:</strong> {viewRow.notes}</p>}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(rejectRow)} title="Reject Expense" subtitle={rejectRow ? `${rejectRow.expense_code} · ${money(rejectRow.final_amount)}` : ''} onClose={() => setRejectRow(null)} size="md"
        footer={
          <>
            <button type="button" onClick={() => setRejectRow(null)} className="btn-secondary">Cancel</button>
            <button type="button" onClick={reject} className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-full transition-colors">Reject Expense</button>
          </>
        }>
        <div className="space-y-4">
          <Field label="Rejection Reason *">
            <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="input-field" placeholder="Why is this expense being rejected?" />
          </Field>
          <Field label="Approval Notes (optional)">
            <textarea rows={2} value={rejectNotes} onChange={(e) => setRejectNotes(e.target.value)} className="input-field" placeholder="Guidance for the submitter…" />
          </Field>
        </div>
      </Modal>

      <Modal open={catOpen} title="Expense Categories" subtitle="Predefined categories can be edited; custom ones can be added or deleted" onClose={() => setCatOpen(false)} size="4xl">
        <div className="space-y-3">
          {categories.map((cat) => {
            const edit = catEdits[cat.id] || { name: cat.name, subcategories: (cat.subcategories || []).join(', ') };
            return (
              <div key={cat.id} className="grid md:grid-cols-[1fr_1.6fr_auto_auto] gap-2.5 items-end rounded-2xl border border-champagne-200 px-4 py-3">
                <Field label="Category Name">
                  <input value={edit.name} onChange={(e) => setCatEdits((m) => ({ ...m, [cat.id]: { ...edit, name: e.target.value } }))} className="input-field" />
                </Field>
                <Field label="Subcategories (comma separated)">
                  <input value={edit.subcategories} onChange={(e) => setCatEdits((m) => ({ ...m, [cat.id]: { ...edit, subcategories: e.target.value } }))} className="input-field" placeholder="Food, Drinks, Dessert" />
                </Field>
                <span className="pb-1">{cat.is_predefined ? <Badge tone="bg-champagne-100 text-champagne-700">Predefined</Badge> : <Badge tone="bg-rosegold-100 text-rosegold-700">Custom</Badge>}</span>
                <div className="flex gap-1.5 pb-0.5">
                  <IconButton title="Save category" onClick={() => saveCategory(cat)}><Check size={15} /></IconButton>
                  {!cat.is_predefined && (
                    <IconButton title="Delete category" danger onClick={async () => { await removeCategory(cat.id); toast.success('Category deleted'); }}><Trash2 size={15} /></IconButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid md:grid-cols-[1fr_1.6fr_auto] gap-2.5 items-end mt-5 rounded-2xl border border-dashed border-champagne-300 bg-champagne-50/60 px-4 py-3">
          <Field label="New Category Name">
            <input value={newCat.name} onChange={(e) => setNewCat((c) => ({ ...c, name: e.target.value }))} className="input-field" placeholder="e.g. Venue Overtime" />
          </Field>
          <Field label="Subcategories (comma separated)">
            <input value={newCat.subcategories} onChange={(e) => setNewCat((c) => ({ ...c, subcategories: e.target.value }))} className="input-field" placeholder="Optional, comma separated" />
          </Field>
          <button type="button" onClick={addCategory} className="btn-primary !py-2.5"><Plus size={14} /> Add</button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Expense"
        message={`Permanently delete expense ${confirmDelete?.expense_code || ''} (${money(confirmDelete?.final_amount || 0)})? This affects all financial totals and cannot be undone.`}
        confirmLabel="Delete Expense"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

export default Expenses;
