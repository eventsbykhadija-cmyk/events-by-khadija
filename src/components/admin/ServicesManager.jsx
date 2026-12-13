import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Store, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, fileToDataUrl } from '../../lib/store';
import { money, toNum } from '../../lib/finance';
import { slugify } from '../../lib/cms';
import {
  Modal, ConfirmDialog, Field, Badge, EmptyState, SearchBox, IconButton,
} from './AdminUI';

export const CATEGORIES = ['Wedding', 'Corporate', 'Birthday', 'Decoration', 'Entertainment', 'Other'];

const blank = {
  name: '', slug: '', category: 'Wedding', short_description: '', description: '',
  featuresText: '', price_starting: '', image_url: '', sort_order: 99,
  is_active: true, status: 'published',
};

const ServicesManager = ({ readOnly = false }) => {
  const { rows: services, loading, create, update, remove } = useCollection('services');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...services].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
    if (!q) return list;
    return list.filter((s) => [s.name, s.category, s.slug].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [services, search]);

  const openCreate = () => { setEditing(null); setForm({ ...blank, sort_order: services.length + 1 }); setFormOpen(true); };
  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name || '', slug: s.slug || '', category: s.category || 'Wedding',
      short_description: s.short_description || '', description: s.description || '',
      featuresText: Array.isArray(s.features) ? s.features.join('\n') : '',
      price_starting: s.price_starting ?? '', image_url: s.image_url || '',
      sort_order: s.sort_order ?? 99, is_active: s.is_active !== false,
      status: s.status || 'published',
    });
    setFormOpen(true);
  };

  const onImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await fileToDataUrl(file);
      setForm((f) => ({ ...f, image_url: url }));
    } catch {
      toast.error('Could not read that image');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Service name is required');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: slugify(form.slug || form.name),
        category: form.category,
        short_description: form.short_description,
        description: form.description,
        features: form.featuresText.split('\n').map((x) => x.trim()).filter(Boolean),
        price_starting: toNum(form.price_starting),
        image_url: form.image_url,
        sort_order: toNum(form.sort_order) || 99,
        is_active: Boolean(form.is_active),
        status: form.status,
      };
      if (editing) await update(editing.id, payload);
      else await create(payload);
      toast.success(editing ? 'Service updated — live on the website' : 'Service added — live on the website');
      setFormOpen(false);
    } catch {
      toast.error('Could not save this service');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (s, patch) => {
    try {
      await update(s.id, patch);
    } catch {
      toast.error('Could not update this service');
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Service deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this service');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
        <SearchBox value={search} onChange={setSearch} placeholder="Search services…" className="sm:max-w-xs w-full" />
        <span className="text-sm text-stone-500">{services.length} service{services.length === 1 ? '' : 's'} · prices in PKR</span>
        {!readOnly && (
          <button type="button" className="btn-primary sm:ml-auto" onClick={openCreate}>
            <Plus size={16} /> Add Service
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-stone-400 text-sm py-10 text-center">Loading services…</p>
      ) : filtered.length ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div key={s.id} className="card overflow-hidden">
              <div className="h-36 bg-beige overflow-hidden">
                {s.image_url ? (
                  <img src={s.image_url} alt={s.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-rosegold-300"><Store size={34} /></div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-playfair font-semibold text-ink">{s.name}</h3>
                  <span className="text-sm font-bold text-ink whitespace-nowrap">{s.price_starting ? money(s.price_starting) : '—'}</span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">/{s.slug} · order {s.sort_order ?? 99}</p>
                <p className="text-sm text-stone-600 mt-2 line-clamp-2">{s.short_description || s.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <Badge tone={s.is_active !== false ? 'bg-sage-100 text-sage-700' : 'bg-stone-100 text-stone-500'}>{s.is_active !== false ? 'Active' : 'Hidden'}</Badge>
                  <Badge tone={s.status === 'published' ? 'bg-champagne-100 text-champagne-700' : 'bg-beige text-stone-500'}>{s.status || 'published'}</Badge>
                </div>
                {!readOnly && (
                  <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-champagne-100">
                    <IconButton title="Edit service" onClick={() => openEdit(s)}><Pencil size={15} /></IconButton>
                    <IconButton title={s.is_active !== false ? 'Deactivate' : 'Activate'} onClick={() => toggle(s, { is_active: s.is_active === false })}>{s.is_active !== false ? <EyeOff size={15} /> : <Eye size={15} />}</IconButton>
                    <IconButton title="Delete service" danger onClick={() => setConfirmDelete(s)}><Trash2 size={15} /></IconButton>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={Store} title="No services found" message="Add your first service — it will appear on the public website immediately." />
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit Service' : 'Add Service'}
        subtitle="Prices are stored in PKR and shown across the website."
        onClose={() => setFormOpen(false)}
        size="3xl"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary" disabled={saving} onClick={submit}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Service'}</button>
          </>
        }
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <Field label="Service Name *">
            <input className="input-field" value={form.name} onChange={set('name')} placeholder="e.g. Wedding Planning" />
          </Field>
          <Field label="URL Slug" hint="Leave blank to auto-generate from the name">
            <input className="input-field" value={form.slug} onChange={set('slug')} placeholder="wedding-planning" />
          </Field>
          <Field label="Category">
            <select className="input-field" value={form.category} onChange={set('category')}>
              {CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}
            </select>
          </Field>
          <Field label="Starting Price (PKR)">
            <input type="number" min="0" step="1" className="input-field" value={form.price_starting} onChange={set('price_starting')} placeholder="350000" />
          </Field>
          <Field label="Short Description" className="sm:col-span-2">
            <input className="input-field" value={form.short_description} onChange={set('short_description')} placeholder="One-line summary shown in listings" />
          </Field>
          <Field label="Full Description" className="sm:col-span-2">
            <textarea className="input-field" rows={4} value={form.description} onChange={set('description')} placeholder="What does this service include?" />
          </Field>
          <Field label="Features (one per line)" className="sm:col-span-2">
            <textarea className="input-field" rows={4} value={form.featuresText} onChange={set('featuresText')} placeholder={'Venue selection\nTheme décor design\nDay-of coordination'} />
          </Field>
          <Field label="Image" className="sm:col-span-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input className="input-field" value={form.image_url} onChange={set('image_url')} placeholder="Image URL…" />
              <label className="btn-secondary shrink-0 cursor-pointer">
                {uploading ? 'Reading…' : 'Upload'}
                <input type="file" accept="image/*" className="hidden" onChange={onImage} />
              </label>
            </div>
            {form.image_url && <img src={form.image_url} alt="" className="mt-3 h-36 w-full object-cover rounded-xl border border-champagne-200" />}
          </Field>
          <Field label="Display Order">
            <input type="number" className="input-field" value={form.sort_order} onChange={set('sort_order')} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Status">
              <select className="input-field" value={form.status} onChange={set('status')}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </Field>
            <Field label="Active on website">
              <select className="input-field" value={String(form.is_active)} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.value === 'true' }))}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </Field>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Service"
        message={`Delete "${confirmDelete?.name || ''}"? It will disappear from the public website.`}
        confirmLabel="Delete Service"
        danger
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={doDelete}
      />
    </div>
  );
};

export default ServicesManager;
