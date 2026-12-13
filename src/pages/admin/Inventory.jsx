import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Boxes, AlertTriangle, PackageCheck, ArrowRightLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections } from '../../lib/store';
import { money, fmtDate, toNum } from '../../lib/finance';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, SearchBox, StatCard, Th, sortRows, nextSort,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 10;
const CONDITIONS = ['New', 'Good', 'Fair', 'Damaged'];
const blankItem = {
  item_name: '', category: '', total_quantity: '', quantity_used: '0',
  purchase_cost: '', rental_cost: '', condition: 'Good',
  assigned_event_id: '', return_date: '', low_stock_threshold: 5,
};

const Inventory = () => {
  const { rows: items, loading, create, update, remove } = useCollection('inventory');
  const { data } = useCollections(['events']);
  const events = data.events || [];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'item_name', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankItem);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [allocItem, setAllocItem] = useState(null);
  const [alloc, setAlloc] = useState({ event_id: '', qty: 1, return_date: '' });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const remainingOf = (item) => Math.max(toNum(item.total_quantity) - toNum(item.quantity_used), 0);
  const isLow = (item) => remainingOf(item) <= (toNum(item.low_stock_threshold ?? 5));

  const categories = useMemo(() => [...new Set(items.map((i) => i.category).filter(Boolean))], [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = items.map((item) => ({ ...item, _remaining: remainingOf(item), _used: toNum(item.quantity_used) }));
    if (categoryFilter !== 'All') list = list.filter((i) => i.category === categoryFilter);
    if (q) list = list.filter((i) => [i.item_name || i.name, i.category, i.item_id].some((v) => String(v || '').toLowerCase().includes(q)));
    return sortRows(list, sort);
     
  }, [items, search, categoryFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const stats = useMemo(() => ({
    totalItems: items.length,
    totalUnits: items.reduce((s, i) => s + toNum(i.total_quantity), 0),
    inUse: items.reduce((s, i) => s + toNum(i.quantity_used), 0),
    lowStock: items.filter(isLow).length,
    assetValue: items.reduce((s, i) => s + toNum(i.purchase_cost) * toNum(i.total_quantity), 0),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [items]);

  const openCreate = () => { setEditing(null); setForm(blankItem); setFormOpen(true); };
  const openEdit = (item) => {
    setEditing(item);
    setForm({
      item_name: item.item_name || item.name || '', category: item.category || '',
      total_quantity: item.total_quantity ?? '', quantity_used: item.quantity_used ?? 0,
      purchase_cost: item.purchase_cost ?? '', rental_cost: item.rental_cost ?? '',
      condition: item.condition || 'Good', assigned_event_id: item.assigned_event_id || '',
      return_date: item.return_date ? String(item.return_date).slice(0, 10) : '',
      low_stock_threshold: item.low_stock_threshold ?? 5,
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.item_name.trim()) return toast.error('Item name is required');
    const total = toNum(form.total_quantity);
    const used = toNum(form.quantity_used);
    if (used > total) return toast.error('Quantity used cannot exceed total quantity');
    setSaving(true);
    try {
      const payload = {
        item_name: form.item_name.trim(),
        category: form.category,
        total_quantity: total,
        quantity_used: used,
        purchase_cost: toNum(form.purchase_cost),
        rental_cost: toNum(form.rental_cost),
        condition: form.condition,
        assigned_event_id: form.assigned_event_id || null,
        return_date: form.return_date || null,
        low_stock_threshold: toNum(form.low_stock_threshold ?? 5),
      };
      if (editing) await update(editing.id, payload);
      else await create(payload);
      toast.success(editing ? 'Item updated' : 'Item added to inventory');
      setFormOpen(false);
    } catch {
      toast.error('Could not save this item');
    } finally {
      setSaving(false);
    }
  };

  const openAllocate = (item) => {
    setAllocItem(item);
    setAlloc({ event_id: item.assigned_event_id || '', qty: 1, return_date: item.return_date ? String(item.return_date).slice(0, 10) : '' });
  };

  const doAllocate = async () => {
    if (!allocItem) return;
    const qty = toNum(alloc.qty);
    const remaining = remainingOf(allocItem);
    if (qty <= 0 || qty > remaining) return toast.error(`Only ${remaining} unit(s) available to allocate`);
    await update(allocItem.id, {
      quantity_used: toNum(allocItem.quantity_used) + qty,
      assigned_event_id: alloc.event_id || null,
      return_date: alloc.return_date || null,
    });
    toast.success(`${qty} × ${allocItem.item_name || allocItem.name} allocated`);
    setAllocItem(null);
  };

  const doReturn = async (item) => {
    await update(item.id, { quantity_used: 0, assigned_event_id: null, return_date: null });
    toast.success(`${item.item_name || item.name} returned to stock`);
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Item deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this item');
    } finally {
      setDeleting(false);
    }
  };

  const formFooter = (
    <>
      <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>Cancel</button>
      <button type="submit" form="inventory-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Item'}</button>
    </>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Inventory & Equipment"
        subtitle="Stock levels, event allocations and low-stock alerts."
        actions={<button type="button" onClick={openCreate} className="btn-primary"><Plus size={16} /> Add Item</button>}
      />

      {stats.lowStock > 0 && (
        <div className="mb-5 rounded-2xl border border-champagne-300 bg-champagne-50 px-5 py-3.5 flex gap-3">
          <AlertTriangle className="text-champagne-700 shrink-0 mt-0.5" size={19} />
          <p className="text-sm text-champagne-900">
            <strong>{stats.lowStock} item(s) at or below their low-stock level:</strong>{' '}
            {items.filter(isLow).map((i) => `${i.item_name || i.name} (${remainingOf(i)} left)`).join(' · ')}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Inventory Items" value={stats.totalItems} icon={Boxes} tone="gold" />
        <StatCard label="Total Units" value={stats.totalUnits} icon={PackageCheck} tone="sage" sub={`${stats.inUse} currently in use`} />
        <StatCard label="Low Stock Alerts" value={stats.lowStock} icon={AlertTriangle} tone="rose" />
        <StatCard label="Asset Value" value={money(stats.assetValue)} icon={Boxes} tone="blush" sub="Purchase cost × quantity" />
      </div>

      <div className="card p-4 mb-5">
        <div className="grid md:grid-cols-3 gap-3">
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search item or category…" className="md:col-span-2" />
          <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="input-field">
            <option value="All">All Categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading inventory…" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[940px]">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  <Th sortKey="item_name" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Item</Th>
                  <Th sortKey="category" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Category</Th>
                  <Th sortKey="total_quantity" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Available / Used / Remaining</Th>
                  <Th sortKey="purchase_cost" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Purchase Cost</Th>
                  <Th sortKey="rental_cost" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Rental Cost</Th>
                  <Th sortKey="condition" currentSort={sort} onSort={(k) => setSort(nextSort(sort, k))}>Condition</Th>
                  <Th>Assigned Event</Th>
                  <th className="px-4 py-3 text-right text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-200">
                {pageRows.length ? pageRows.map((item) => {
                  const low = isLow(item);
                  return (
                    <tr key={item.id} className={`hover:bg-beige/70 ${low ? 'bg-red-50/50' : ''}`}>
                      <td className="px-4 py-3">
                        <span className="font-medium text-ink block">{item.item_name || item.name}</span>
                        <span className="text-xs text-stone-400">{item.item_id || ''}{low ? ' · Low stock' : ''}</span>
                      </td>
                      <td className="px-4 py-3 text-stone-600">{item.category || '—'}</td>
                      <td className="px-4 py-3 text-stone-600 whitespace-nowrap">
                        <span className="font-medium text-ink">{item._remaining}</span> available · {item._used} used · {toNum(item.total_quantity)} total
                        {low && <Badge tone="bg-red-100 text-red-700 ml-2">Low Stock</Badge>}
                      </td>
                      <td className="px-4 py-3 text-stone-600">{money(item.purchase_cost)}</td>
                      <td className="px-4 py-3 text-stone-600">{money(item.rental_cost)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={item.condition === 'Damaged' ? 'bg-red-100 text-red-700' : item.condition === 'New' ? 'bg-sage-100 text-sage-700' : 'bg-beige text-stone-700'}>{item.condition || 'Good'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-stone-600 whitespace-nowrap">
                        {item.assigned_event_id
                          ? `${events.find((e) => e.id === item.assigned_event_id)?.name || 'Event'}${item.return_date ? <span className="block text-xs text-stone-400">Return by {fmtDate(item.return_date)}</span> : null}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          {item._remaining > 0 && (
                            <IconButton title="Allocate to an event" onClick={() => openAllocate(item)}><ArrowRightLeft size={15} /></IconButton>
                          )}
                          {toNum(item.quantity_used) > 0 && (
                            <IconButton title="Return all units to stock" onClick={() => doReturn(item)}><PackageCheck size={15} /></IconButton>
                          )}
                          <IconButton title="Edit item" onClick={() => openEdit(item)}><Pencil size={15} /></IconButton>
                          <IconButton title="Delete item" danger onClick={() => setConfirmDelete(item)}><Trash2 size={15} /></IconButton>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan="8"><EmptyState icon={Boxes} title="No inventory items found" message="Track equipment, rentals and allocations from one place."><button type="button" onClick={openCreate} className="btn-primary"><Plus size={15} /> Add Item</button></EmptyState></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      )}

      <Modal open={formOpen} title={editing ? `Edit ${editing.item_name || editing.name}` : 'Add Inventory Item'} onClose={() => setFormOpen(false)} size="2xl" footer={formFooter}>
        <form id="inventory-form" onSubmit={submit}>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Item Name *"><input value={form.item_name} onChange={set('item_name')} className="input-field" required placeholder="e.g. Chiavari Chair (Gold)" /></Field>
            <Field label="Category"><input value={form.category} onChange={set('category')} className="input-field" placeholder="Furniture, Lighting, Sound…" /></Field>
            <Field label="Quantity Available (Total) *"><input type="number" min="0" value={form.total_quantity} onChange={set('total_quantity')} className="input-field" required placeholder="0" /></Field>
            <Field label="Quantity Used" hint="Remaining = Total − Used"><input type="number" min="0" value={form.quantity_used} onChange={set('quantity_used')} className="input-field" placeholder="0" /></Field>
            <Field label="Purchase Cost (PKR)"><input type="number" min="0" step="0.01" value={form.purchase_cost} onChange={set('purchase_cost')} className="input-field" placeholder="0" /></Field>
            <Field label="Rental Cost (PKR)"><input type="number" min="0" step="0.01" value={form.rental_cost} onChange={set('rental_cost')} className="input-field" placeholder="0" /></Field>
            <Field label="Condition">
              <select value={form.condition} onChange={set('condition')} className="input-field">
                {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Low-Stock Threshold">
              <input type="number" min="0" value={form.low_stock_threshold} onChange={set('low_stock_threshold')} className="input-field" />
            </Field>
            <Field label="Assigned Event">
              <select value={form.assigned_event_id} onChange={set('assigned_event_id')} className="input-field">
                <option value="">— None —</option>
                {events.filter((e) => !e.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
              </select>
            </Field>
            <Field label="Return Date">
              <input type="date" value={form.return_date} onChange={set('return_date')} className="input-field" />
            </Field>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(allocItem)} title={`Allocate ${allocItem?.item_name || allocItem?.name || ''}`} subtitle={allocItem ? `${remainingOf(allocItem)} unit(s) available` : ''} onClose={() => setAllocItem(null)} size="md"
        footer={
          <>
            <button type="button" onClick={() => setAllocItem(null)} className="btn-secondary">Cancel</button>
            <button type="button" onClick={doAllocate} className="btn-primary">Allocate</button>
          </>
        }>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Event">
            <select value={alloc.event_id} onChange={(e) => setAlloc((a) => ({ ...a, event_id: e.target.value }))} className="input-field">
              <option value="">— None —</option>
              {events.filter((x) => !x.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
            </select>
          </Field>
          <Field label="Quantity to Allocate *">
            <input type="number" min="1" value={alloc.qty} onChange={(e) => setAlloc((a) => ({ ...a, qty: e.target.value }))} className="input-field" />
          </Field>
          <Field label="Return Date" className="sm:col-span-2">
            <input type="date" value={alloc.return_date} onChange={(e) => setAlloc((a) => ({ ...a, return_date: e.target.value }))} className="input-field" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Item"
        message={`Permanently delete “${confirmDelete?.item_name || confirmDelete?.name}” from inventory?`}
        confirmLabel="Delete Item"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

export default Inventory;
