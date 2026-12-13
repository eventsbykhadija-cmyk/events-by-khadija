import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LayoutTemplate, FileText, Settings2, Palette, Store, BadgePercent, Images, History,
  Plus, Trash2, Pencil, GripVertical, ArrowUp, ArrowDown, Eye, Save, Send, Archive,
  Monitor, Tablet, Smartphone, X, Check, Globe,
  RotateCcw, Info, ExternalLink, Upload, EyeOff, Phone, Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections, fileToDataUrl } from '../../lib/store';
import { money, toNum } from '../../lib/finance';
import {
  clone, slugify, newSection, DEFAULT_SETTINGS, DEFAULT_NAVIGATION, DEFAULT_THEME,
  publishCmsRow, unpublishPage, restoreRevision as restoreRevisionHelper, hasUnpublishedChanges,
  defaultSeoFor, ensureCmsSeeded,
} from '../../lib/cms';
import { usePermissions } from '../../lib/permissions';
import { useAuth } from '../../contexts/AuthContext';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  IconButton, StatCard,
} from '../../components/admin/AdminUI';
import ServicesManager from '../../components/admin/ServicesManager';
import CmsSections, { CmsHero } from '../../components/cms/CmsSections';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutTemplate },
  { key: 'pages', label: 'Pages', icon: FileText },
  { key: 'site', label: 'Site, Contact & Nav', icon: Settings2 },
  { key: 'branding', label: 'Branding & Logo', icon: Image },
  { key: 'theme', label: 'Theme & Design', icon: Palette },
  { key: 'animation', label: 'Animation Settings', icon: Settings },
  { key: 'services', label: 'Services', icon: Store },
  { key: 'packages', label: 'Packages', icon: BadgePercent },
  { key: 'gallery', label: 'Gallery & Media', icon: Images },
  { key: 'revisions', label: 'Publish History', icon: History },
];

const SECTION_TYPES = [
  { value: 'text', label: 'Text block' },
  { value: 'image', label: 'Image banner' },
  { value: 'about', label: 'About / split' },
  { value: 'services', label: 'Services grid' },
  { value: 'gallery', label: 'Gallery grid' },
  { value: 'testimonials', label: 'Testimonials' },
  { value: 'stats', label: 'Statistics' },
  { value: 'features', label: 'Feature checklist' },
  { value: 'contact', label: 'Contact cards + map' },
  { value: 'cta', label: 'Call-to-action banner' },
];

const BG_OPTIONS = [
  { value: 'ivory', label: 'Ivory' },
  { value: 'white', label: 'White' },
  { value: 'beige', label: 'Beige' },
  { value: 'blush', label: 'Blush pink' },
  { value: 'sage', label: 'Sage' },
  { value: 'gradient', label: 'Gold–rose gradient' },
];

const FONTS = ['Playfair Display', 'Jost', 'Great Vibes', 'Poppins', 'Lora'];

/* ---------------- shared bits ---------------- */

const ImageUrlField = ({ label, hint, value, onChange }) => {
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      onChange(await fileToDataUrl(file));
    } catch {
      toast.error('Could not read that image');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };
  return (
    <Field label={label} hint={hint}>
      <div className="flex gap-2">
        <input className="input-field" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="https://… or upload an image" />
        <label className="btn-secondary shrink-0 cursor-pointer">
          <Upload size={15} /> {busy ? '…' : 'Upload'}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
      </div>
      {value && <img src={value} alt="" className="mt-2 h-28 w-full object-cover rounded-xl border border-champagne-200" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
    </Field>
  );
};

function useSingleton(collection, itemKey, defaults, merge) {
  const coll = useCollection(collection);
  const row = coll.rows.find((r) => r.item_key === itemKey) || null;
  const [draft, setDraft] = useState(null);
  const [loadedFor, setLoadedFor] = useState(null);

  useEffect(() => {
    if (row && loadedFor !== row.id) {
      const source = row.draft_data && Object.keys(row.draft_data).length ? row.draft_data : (row.published_data || defaults);
      setDraft(merge ? merge(clone(defaults), clone(source)) : { ...clone(defaults), ...clone(source) });
      setLoadedFor(row.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row?.id]);

  const saveDraft = async (data = draft) => {
    if (!data) return null;
    if (row) return coll.update(row.id, { draft_data: data, updated_by: '' });
    return coll.create({ item_key: itemKey, draft_data: data, published_data: {} });
  };

  return { ...coll, row, draft, setDraft, saveDraft };
}

const DirtyDot = () => <span className="inline-block h-2 w-2 rounded-full bg-rosegold-500 ml-1.5" title="Unpublished changes" />;

const PublishButtons = ({ onSaveDraft, onPublish, saving, canPublish, publishLabel = 'Publish' }) => (
  <div className="flex flex-wrap gap-2">
    <button type="button" className="btn-secondary" disabled={saving} onClick={onSaveDraft}>
      <Save size={15} /> Save Draft
    </button>
    <button
      type="button"
      className="btn-primary"
      disabled={saving || !canPublish}
      title={canPublish ? '' : 'Only Super Admin can publish (publish_website permission)'}
      onClick={onPublish}
    >
      <Send size={15} /> {saving ? 'Working…' : publishLabel}
    </button>
    {!canPublish && <span className="text-xs text-stone-400 self-center">Publishing needs Super Admin</span>}
  </div>
);

/* ---------------- Overview ---------------- */

const OverviewTab = ({ goTab, canPublish }) => {
  const { data } = useCollections(['website_pages', 'website_settings', 'website_navigation', 'website_themes', 'website_seo', 'website_revisions', 'services', 'service_packages', 'gallery_items']);
  const { user } = useAuth();
  const [publishing, setPublishing] = useState(false);
  const by = user?.email || 'admin';

  const pages = data.website_pages || [];
  const singletons = [
    ...(data.website_settings || []), ...(data.website_navigation || []),
    ...(data.website_themes || []), ...(data.website_seo || []),
  ];
  const unpublished = useMemo(
    () => [...pages, ...singletons].filter(hasUnpublishedChanges).length,
    [pages, singletons],
  );
  const revisions = [...(data.website_revisions || [])].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 6);

  const publishAll = async () => {
    setPublishing(true);
    try {
      const typeOf = (c) => ({ website_settings: 'settings', website_navigation: 'navigation', website_themes: 'theme', website_seo: 'seo', website_pages: 'page' }[c]);
      const jobs = [
        ...(data.website_settings || []).map((r) => ['website_settings', r]),
        ...(data.website_navigation || []).map((r) => ['website_navigation', r]),
        ...(data.website_themes || []).map((r) => ['website_themes', r]),
        ...(data.website_seo || []).map((r) => ['website_seo', r]),
        ...pages.map((r) => ['website_pages', r]),
      ].filter(([, r]) => hasUnpublishedChanges(r) && r.draft_data);
      for (const [collection, row] of jobs) {
        await publishCmsRow(collection, row, {
          entityType: typeOf(collection),
          entityKey: row.item_key || row.slug,
          entityLabel: row.title || row.item_key || collection,
          createdBy: by,
        });
      }
      toast.success(`Published ${jobs.length} item${jobs.length === 1 ? '' : 's'} — the public website is up to date`);
    } catch {
      toast.error('Publishing hit a problem — try again');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-5">
        <StatCard label="Website Pages" value={pages.length} sub={`${pages.filter((p) => p.status === 'published').length} published`} icon={FileText} tone="gold" />
        <StatCard label="Unpublished Changes" value={unpublished} sub="Drafts waiting to go live" icon={Send} tone="rose" />
        <StatCard label="Services & Packages" value={(data.services || []).length + (data.service_packages || []).length} sub="Shown with PKR prices" icon={Store} tone="sage" />
        <StatCard label="Gallery Items" value={(data.gallery_items || []).length} sub="Photos & videos" icon={Images} tone="blush" />
      </div>

      <div className="card p-5 mb-5 flex flex-col md:flex-row md:items-center gap-4">
        <div className="min-w-0">
          <h3 className="font-playfair text-lg font-semibold text-ink">Publishing workflow</h3>
          <p className="text-sm text-stone-500 leading-relaxed mt-1">
            Edit anything → <strong className="text-ink">Save Draft</strong> → <strong className="text-ink">Preview</strong> →{' '}
            <strong className="text-ink">Publish</strong>. Visitors only ever see published content.
            Every publish stores a restore point under Publish History.
          </p>
        </div>
        <div className="md:ml-auto flex gap-2 shrink-0">
          <button type="button" className="btn-secondary" onClick={() => goTab('pages')}><FileText size={15} /> Edit Pages</button>
          <button type="button" className="btn-primary" disabled={publishing || !canPublish || !unpublished} onClick={publishAll}>
            <Send size={15} /> {publishing ? 'Publishing…' : `Publish All (${unpublished})`}
          </button>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-playfair text-lg font-semibold text-ink mb-4 flex items-center gap-2"><History size={18} className="text-rosegold-500" /> Recent publishes</h3>
        {revisions.length ? (
          <ul className="divide-y divide-champagne-100">
            {revisions.map((r) => (
              <li key={r.id} className="py-3 flex items-center gap-3 text-sm">
                <Badge tone="bg-champagne-100 text-champagne-700">{r.action || 'publish'}</Badge>
                <span className="font-medium text-ink">{r.entity_label || r.entity_key}</span>
                <span className="text-stone-400 text-xs">{r.entity_type} · {r.created_by || ''}</span>
                <span className="ml-auto text-xs text-stone-400">{r.created_at ? new Date(r.created_at).toLocaleString() : ''}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-400">No publishes recorded yet. Your seeded content is already live.</p>
        )}
      </div>
    </div>
  );
};

/* ---------------- Pages (visual builder) ---------------- */

const blankHero = () => ({
  eyebrow: '', heading: '', description: '', image: '',
  primaryButtonText: 'Contact Us', primaryButtonUrl: '/contact',
  secondaryButtonText: '', secondaryButtonUrl: '',
});

const PagesTab = ({ canEdit, canPublish }) => {
  const { rows: pages, loading, create, update, remove } = useCollection('website_pages');
  const seoColl = useCollection('website_seo');
  const { user } = useAuth();
  const by = user?.email || 'admin';

  const [selectedSlug, setSelectedSlug] = useState(null);
  const [form, setForm] = useState(null);
  const [seo, setSeo] = useState(null);
  const [loadedFor, setLoadedFor] = useState(null);
  const [seoLoadedFor, setSeoLoadedFor] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [openSection, setOpenSection] = useState(null);
  const [addType, setAddType] = useState('text');
  const [dragIdx, setDragIdx] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const sorted = useMemo(() => [...pages].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99)), [pages]);
  const selected = sorted.find((p) => p.slug === selectedSlug) || sorted[0] || null;

  useEffect(() => {
    if (selected && loadedFor !== selected.id) {
      const d = clone(selected.draft_data || selected.published_data || {});
      setForm({
        title: selected.title || d.title || '',
        slug: selected.slug,
        description: d.description || '',
        sort_order: selected.sort_order ?? 99,
        hero: { ...blankHero(), ...(d.hero || {}) },
        sections: Array.isArray(d.sections) ? d.sections : [],
      });
      setLoadedFor(selected.id);
      setOpenSection(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  // Load SEO draft for the selected page once its row arrives.
  useEffect(() => {
    if (!selected) return;
    const seoRow = seoColl.rows.find((r) => r.item_key === selected.slug);
    if (seoRow && seoLoadedFor !== seoRow.id) {
      const seoData = seoRow.draft_data && Object.keys(seoRow.draft_data).length
        ? seoRow.draft_data
        : defaultSeoFor(selected.title, form?.description || '');
      setSeo({ ...defaultSeoFor(selected.title, ''), ...clone(seoData) });
      setSeoLoadedFor(seoRow.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.slug, seoColl.rows.length]);

  const setF = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setHero = (key) => (e) => setForm((f) => ({ ...f, hero: { ...f.hero, [key]: e.target.value } }));
  const setSeoF = (key) => (e) => setSeo((s) => ({ ...s, [key]: e.target.value }));

  const patchSection = (id, patch) => setForm((f) => ({
    ...f,
    sections: f.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
  }));

  const moveSection = (idx, dir) => {
    setForm((f) => {
      const list = [...f.sections];
      const [item] = list.splice(idx, 1);
      list.splice(idx + dir, 0, item);
      return { ...f, sections: list };
    });
  };

  const onDropSection = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    setForm((f) => {
      const list = [...f.sections];
      const [item] = list.splice(dragIdx, 1);
      list.splice(targetIdx, 0, item);
      return { ...f, sections: list };
    });
    setDragIdx(null);
  };

  const createPage = async () => {
    const title = newTitle.trim();
    if (!title) return toast.error('Give the page a title first');
    let slug = slugify(title);
    if (pages.some((p) => p.slug === slug)) slug = `${slug}-${pages.length + 1}`;
    const data = {
      title,
      description: '',
      hero: { ...blankHero(), heading: title },
      sections: [newSection('text', { title: 'New section', text: 'Start writing here…' })],
    };
    try {
      const row = await create({ slug, title, status: 'draft', sort_order: pages.length + 1, draft_data: data, published_data: {}, updated_by: by });
      await seoColl.create({ item_key: slug, draft_data: defaultSeoFor(title, ''), published_data: {} }).catch(() => {});
      setNewTitle('');
      setSelectedSlug(row.slug);
      setLoadedFor(null);
      toast.success(`Draft page created at /page/${slug} — publish it when ready`);
    } catch {
      toast.error('Could not create this page');
    }
  };

  const saveDraft = async () => {
    if (!selected || !form) return null;
    const slug = slugify(form.slug || selected.slug);
    if (slug !== selected.slug && pages.some((p) => p.slug === slug)) {
      toast.error('That URL slug is already used by another page');
      return null;
    }
    setSaving(true);
    try {
      const draftData = { title: form.title, description: form.description, hero: form.hero, sections: form.sections };
      const updated = await update(selected.id, {
        title: form.title, slug, sort_order: toNum(form.sort_order) || 99,
        draft_data: draftData, updated_by: by,
      });
      const seoRow = seoColl.rows.find((r) => r.item_key === selected.slug || r.item_key === slug);
      if (seoRow) await seoColl.update(seoRow.id, { item_key: slug, draft_data: seo, updated_by: by });
      else await seoColl.create({ item_key: slug, draft_data: seo, published_data: {}, updated_by: by });
      setSelectedSlug(slug);
      toast.success('Draft saved — visitors still see the published version');
      return updated;
    } catch {
      toast.error('Could not save this draft');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    const updated = await saveDraft();
    if (!updated) return;
    setSaving(true);
    try {
      const fresh = { ...updated, draft_data: formToData(form) };
      await publishCmsRow('website_pages', fresh, { entityType: 'page', entityKey: fresh.slug, entityLabel: fresh.title, createdBy: by });
      const seoRow = seoColl.rows.find((r) => r.item_key === fresh.slug);
      if (seoRow) {
        await publishCmsRow('website_seo', { ...seoRow, draft_data: seo }, { entityType: 'seo', entityKey: fresh.slug, entityLabel: `SEO · ${fresh.title}`, createdBy: by });
      }
      setLoadedFor(null);
      toast.success(`"${fresh.title}" is live at /${fresh.slug === 'home' ? '' : fresh.slug === 'about' ? 'about' : `page/${fresh.slug}`}`);
    } catch {
      toast.error('Publish failed — draft is saved, please retry');
    } finally {
      setSaving(false);
    }
  };

  const formToData = (f) => ({ title: f.title, description: f.description, hero: f.hero, sections: f.sections });

  const doUnpublish = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await unpublishPage(selected, by);
      setLoadedFor(null);
      toast.success('Page unpublished — visitors can no longer see it');
    } catch {
      toast.error('Could not unpublish this page');
    } finally {
      setSaving(false);
    }
  };

  const doArchive = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await update(selected.id, { status: 'archived' });
      setLoadedFor(null);
      toast.success('Page archived');
    } catch {
      toast.error('Could not archive this page');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      const seoRow = seoColl.rows.find((r) => r.item_key === confirmDelete.slug);
      if (seoRow) await seoColl.remove(seoRow.id).catch(() => {});
      setConfirmDelete(null);
      setSelectedSlug(null);
      setLoadedFor(null);
      toast.success('Page deleted');
    } catch {
      toast.error('Could not delete this page');
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !pages.length) return <LoadingState label="Loading pages…" />;

  const previewWidth = previewDevice === 'desktop' ? '100%' : previewDevice === 'tablet' ? 720 : 390;

  return (
    <div className="grid lg:grid-cols-[300px_1fr] gap-5 items-start">
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-champagne-200">
          <h3 className="font-playfair font-semibold text-ink mb-3">Website Pages</h3>
          <div className="flex gap-2">
            <input className="input-field" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="New page title…" disabled={!canEdit} />
            <button type="button" className="btn-primary shrink-0 !px-3.5" onClick={createPage} disabled={!canEdit} title="Create draft page"><Plus size={16} /></button>
          </div>
          <p className="text-xs text-stone-400 mt-2">New pages open as drafts at <span className="text-ink">/page/&lt;slug&gt;</span> once published.</p>
        </div>
        <ul className="divide-y divide-champagne-100 max-h-[560px] overflow-y-auto">
          {sorted.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => { setSelectedSlug(p.slug); }}
                className={`w-full text-left px-4 py-3 transition-colors ${selected?.id === p.id ? 'bg-rosegold-50' : 'hover:bg-beige/60'}`}
              >
                <span className="flex items-center text-sm font-medium text-ink">
                  {p.title || p.slug}
                  {hasUnpublishedChanges(p) && <DirtyDot />}
                </span>
                <span className="text-xs text-stone-400">/{p.slug} · order {p.sort_order ?? 99}</span>
                <span className="block mt-1.5">
                  <Badge tone={p.status === 'published' ? 'bg-sage-100 text-sage-700' : p.status === 'archived' ? 'bg-stone-200 text-stone-600' : 'bg-champagne-100 text-champagne-700'}>{p.status}</Badge>
                </span>
              </button>
            </li>
          ))}
          {!sorted.length && <li className="px-4 py-8 text-sm text-stone-400 text-center">No pages yet.</li>}
        </ul>
      </div>

      <div className="card p-4 sm:p-6 min-w-0">
        {!selected || !form ? (
          <EmptyState icon={FileText} title="Select a page" message="Choose a page on the left, or create a new draft page." />
        ) : (
          <fieldset disabled={!canEdit} className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-playfair text-xl font-semibold text-ink flex items-center gap-2">
                  Editing: {form.title || selected.title}
                  {hasUnpublishedChanges(selected) && <DirtyDot />}
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Live at <span className="text-ink font-medium">/{selected.slug === 'home' ? '' : selected.slug}</span> · status: <span className="text-ink font-medium">{selected.status}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary !px-3.5" onClick={() => setPreviewOpen(true)}><Eye size={15} /> Preview draft</button>
                <a href={selected.slug === 'home' ? '/' : `/${selected.slug}`} target="_blank" rel="noreferrer" className="btn-outline !px-3.5"><ExternalLink size={15} /> Live</a>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Page Title">
                <input className="input-field" value={form.title} onChange={setF('title')} />
              </Field>
              <Field label="URL Slug" hint="Warning: changing this breaks existing links to the page">
                <input className="input-field" value={form.slug} onChange={setF('slug')} />
              </Field>
              <Field label="Meta Description (page summary)" className="sm:col-span-2">
                <textarea className="input-field" rows={2} value={form.description} onChange={setF('description')} placeholder="Short summary used in search results & page intro" />
              </Field>
              <Field label="Sort Order">
                <input type="number" className="input-field" value={form.sort_order} onChange={setF('sort_order')} />
              </Field>
            </div>

            <div className="rounded-2xl border border-champagne-200 p-4 sm:p-5 bg-beige/40">
              <h4 className="font-playfair font-semibold text-ink mb-4">Hero Section</h4>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Eyebrow (script text)">
                  <input className="input-field" value={form.hero.eyebrow} onChange={setHero('eyebrow')} placeholder="Events by Khadija" />
                </Field>
                <Field label="Heading">
                  <input className="input-field" value={form.hero.heading} onChange={setHero('heading')} />
                </Field>
                <Field label="Description" className="sm:col-span-2">
                  <textarea className="input-field" rows={2} value={form.hero.description} onChange={setHero('description')} />
                </Field>
                <ImageUrlField label="Hero Background Image" value={form.hero.image} onChange={(v) => setForm((f) => ({ ...f, hero: { ...f.hero, image: v } }))} />
                <div className="grid grid-cols-2 gap-3 content-start">
                  <Field label="Button 1 Text"><input className="input-field" value={form.hero.primaryButtonText} onChange={setHero('primaryButtonText')} /></Field>
                  <Field label="Button 1 URL"><input className="input-field" value={form.hero.primaryButtonUrl} onChange={setHero('primaryButtonUrl')} /></Field>
                  <Field label="Button 2 Text"><input className="input-field" value={form.hero.secondaryButtonText} onChange={setHero('secondaryButtonText')} placeholder="Optional" /></Field>
                  <Field label="Button 2 URL"><input className="input-field" value={form.hero.secondaryButtonUrl} onChange={setHero('secondaryButtonUrl')} placeholder="/services" /></Field>
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h4 className="font-playfair font-semibold text-ink">Content Sections <span className="text-sm text-stone-400 font-sans font-normal">({form.sections.length}) — drag to reorder</span></h4>
                <div className="flex gap-2">
                  <select className="input-field !w-auto !py-2 !px-3 text-sm" value={addType} onChange={(e) => setAddType(e.target.value)}>
                    {SECTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <button
                    type="button"
                    className="btn-secondary !px-3.5 !py-2 text-sm"
                    onClick={() => {
                      const s = newSection(addType, { title: SECTION_TYPES.find((t) => t.value === addType)?.label || 'Section' });
                      setForm((f) => ({ ...f, sections: [...f.sections, s] }));
                      setOpenSection(s.id);
                    }}
                  >
                    <Plus size={15} /> Add section
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {form.sections.map((section, idx) => {
                  const open = openSection === section.id;
                  return (
                    <div
                      key={section.id}
                      className={`rounded-2xl border overflow-hidden ${dragIdx === idx ? 'border-primary-400 opacity-70' : 'border-champagne-200'} bg-white`}
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragEnd={() => setDragIdx(null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => onDropSection(idx)}
                    >
                      <div className="flex items-center gap-2 px-3.5 py-2.5 bg-beige/60 border-b border-champagne-100 cursor-grab active:cursor-grabbing">
                        <GripVertical size={16} className="text-stone-400 shrink-0" />
                        <span className="text-xs font-semibold text-stone-500 w-6">{idx + 1}.</span>
                        <button type="button" className="flex-1 min-w-0 text-left" onClick={() => setOpenSection(open ? null : section.id)}>
                          <span className="block truncate text-sm font-medium text-ink">{section.title || SECTION_TYPES.find((t) => t.value === section.type)?.label || section.type}</span>
                          <span className="block text-xs text-stone-400">{SECTION_TYPES.find((t) => t.value === section.type)?.label || section.type}{section.bg ? ` · ${section.bg}` : ''}</span>
                        </button>
                        <button type="button" className="text-stone-400 hover:text-primary-600 p-1" disabled={idx === 0} onClick={() => moveSection(idx, -1)} title="Move up"><ArrowUp size={14} /></button>
                        <button type="button" className="text-stone-400 hover:text-primary-600 p-1" disabled={idx === form.sections.length - 1} onClick={() => moveSection(idx, 1)} title="Move down"><ArrowDown size={14} /></button>
                        <button
                          type="button"
                          className="text-red-400 hover:text-red-600 p-1"
                          title="Remove section"
                          onClick={() => setForm((f) => ({ ...f, sections: f.sections.filter((s) => s.id !== section.id) }))}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      {open && (
                        <div className="p-4 grid sm:grid-cols-2 gap-4">
                          <Field label="Section Type">
                            <select className="input-field" value={section.type} onChange={(e) => patchSection(section.id, { type: e.target.value })}>
                              {SECTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                            </select>
                          </Field>
                          <Field label="Background">
                            <select className="input-field" value={BG_OPTIONS.some((b) => b.value === section.bg) ? section.bg : 'ivory'} onChange={(e) => patchSection(section.id, { bg: e.target.value })}>
                              {BG_OPTIONS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                            </select>
                          </Field>
                          <Field label="Eyebrow (script text)">
                            <input className="input-field" value={section.eyebrow || ''} onChange={(e) => patchSection(section.id, { eyebrow: e.target.value })} />
                          </Field>
                          <Field label="Title">
                            <input className="input-field" value={section.title || ''} onChange={(e) => patchSection(section.id, { title: e.target.value })} />
                          </Field>
                          <Field label="Subtitle" className="sm:col-span-2">
                            <input className="input-field" value={section.subtitle || ''} onChange={(e) => patchSection(section.id, { subtitle: e.target.value })} />
                          </Field>
                          <Field label="Text" className="sm:col-span-2" hint="Separate paragraphs with a blank line">
                            <textarea className="input-field" rows={4} value={section.text || ''} onChange={(e) => patchSection(section.id, { text: e.target.value })} />
                          </Field>
                          {(section.type === 'about' || section.type === 'image' || section.type === 'text') && (
                            <ImageUrlField label={section.type === 'about' ? 'Main Image' : 'Image'} value={section.image} onChange={(v) => patchSection(section.id, { image: v })} />
                          )}
                          {section.type === 'about' && (
                            <ImageUrlField label="Small Overlapping Image (optional)" value={section.image2} onChange={(v) => patchSection(section.id, { image2: v })} />
                          )}
                          {(section.type === 'about' || section.type === 'features') && (
                            <Field label="Bullet Points (one per line)" className="sm:col-span-2">
                              <textarea
                                className="input-field"
                                rows={3}
                                value={(section.points || []).join('\n')}
                                onChange={(e) => patchSection(section.id, { points: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })}
                              />
                            </Field>
                          )}
                          {['about', 'image', 'text', 'gallery', 'cta'].includes(section.type) && (
                            <>
                              <Field label="Button Text"><input className="input-field" value={section.buttonText || ''} onChange={(e) => patchSection(section.id, { buttonText: e.target.value })} placeholder="Optional" /></Field>
                              <Field label="Button URL"><input className="input-field" value={section.buttonUrl || ''} onChange={(e) => patchSection(section.id, { buttonUrl: e.target.value })} placeholder="/contact" /></Field>
                            </>
                          )}
                          {section.type === 'cta' && (
                            <>
                              <Field label="Second Button Text"><input className="input-field" value={section.button2Text || ''} onChange={(e) => patchSection(section.id, { button2Text: e.target.value })} placeholder="Optional" /></Field>
                              <Field label="Second Button URL"><input className="input-field" value={section.button2Url || ''} onChange={(e) => patchSection(section.id, { button2Url: e.target.value })} placeholder="/request-quote" /></Field>
                            </>
                          )}
                          {['services', 'gallery', 'testimonials', 'stats', 'contact'].includes(section.type) && (
                            <p className="sm:col-span-2 text-xs text-stone-400 bg-beige/60 border border-champagne-100 rounded-xl px-3.5 py-2.5">
                              This section renders live from its own module ({section.type === 'services' ? 'Services tab' : section.type === 'gallery' ? 'Gallery tab' : section.type === 'testimonials' ? 'testimonials' : 'Site Settings'}) — no fields needed here.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {!form.sections.length && <p className="text-sm text-stone-400 text-center py-6">No sections yet — add your first content block above.</p>}
              </div>
            </div>

            {seo && (
              <div className="rounded-2xl border border-champagne-200 p-4 sm:p-5">
                <h4 className="font-playfair font-semibold text-ink mb-1">SEO &amp; Social Sharing</h4>
                <p className="text-xs text-stone-400 mb-4">Saved with the draft; published together with this page.</p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="SEO Title"><input className="input-field" value={seo.title || ''} onChange={setSeoF('title')} /></Field>
                  <Field label="Canonical URL"><input className="input-field" value={seo.canonical || ''} onChange={setSeoF('canonical')} placeholder="https://yourdomain.com/…" /></Field>
                  <Field label="Meta Description" className="sm:col-span-2"><textarea className="input-field" rows={2} value={seo.description || ''} onChange={setSeoF('description')} /></Field>
                  <Field label="Keywords"><input className="input-field" value={seo.keywords || ''} onChange={setSeoF('keywords')} /></Field>
                  <Field label="Indexing">
                    <select className="input-field" value={seo.indexing || 'index,follow'} onChange={setSeoF('indexing')}>
                      <option value="index,follow">Index, follow</option>
                      <option value="noindex,follow">No index, follow</option>
                      <option value="index,nofollow">Index, no follow</option>
                      <option value="noindex,nofollow">No index, no follow</option>
                    </select>
                  </Field>
                  <Field label="Social Title"><input className="input-field" value={seo.ogTitle || ''} onChange={setSeoF('ogTitle')} placeholder="Defaults to SEO title" /></Field>
                  <Field label="Social Image URL"><input className="input-field" value={seo.ogImage || ''} onChange={setSeoF('ogImage')} /></Field>
                  <Field label="Social Description" className="sm:col-span-2"><textarea className="input-field" rows={2} value={seo.ogDescription || ''} onChange={setSeoF('ogDescription')} placeholder="Defaults to meta description" /></Field>
                </div>
              </div>
            )}

            <div className="flex flex-col xl:flex-row xl:items-center gap-4 pt-2 border-t border-champagne-200">
              <PublishButtons onSaveDraft={saveDraft} onPublish={publish} saving={saving} canPublish={canPublish} publishLabel="Publish Page" />
              <div className="flex flex-wrap gap-2 xl:ml-auto">
                {selected.status === 'published' && (
                  <button type="button" className="btn-outline !px-4" disabled={saving} onClick={doUnpublish}>Unpublish</button>
                )}
                <button type="button" className="btn-outline !px-4" disabled={saving} onClick={doArchive}><Archive size={15} /> Archive</button>
                <button type="button" className="btn-outline !px-4 !text-red-600 !border-red-200 hover:!bg-red-50" onClick={() => setConfirmDelete(selected)}><Trash2 size={15} /> Delete</button>
              </div>
            </div>
          </fieldset>
        )}
      </div>

      <Modal open={previewOpen} title={`Preview — ${form?.title || ''} (draft)`} subtitle="This is your unsaved-live draft exactly as visitors will see it after publishing." onClose={() => setPreviewOpen(false)} size="6xl">
        <div className="flex items-center gap-2 mb-4">
          {[{ key: 'desktop', icon: Monitor, label: 'Desktop' }, { key: 'tablet', icon: Tablet, label: 'Tablet' }, { key: 'mobile', icon: Smartphone, label: 'Mobile' }].map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setPreviewDevice(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border ${previewDevice === key ? 'bg-primary-500 text-white border-primary-500' : 'border-champagne-300 bg-white text-ink hover:bg-beige'}`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
          <span className="text-xs text-stone-400 ml-auto">Unpublished — only you can see this preview</span>
        </div>
        <div className="rounded-2xl border border-champagne-200 bg-ivory overflow-hidden mx-auto transition-all" style={{ maxWidth: previewWidth }}>
          <div className="cms-public max-h-[62vh] overflow-y-auto">
            <CmsHero hero={form?.hero} />
            <CmsSections sections={form?.sections} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Page"
        message={`Permanently delete "${confirmDelete?.title || confirmDelete?.slug}"? The live page will disappear immediately. This cannot be undone (publish history snapshots are kept).`}
        confirmLabel="Delete Page"
        danger
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={doDelete}
      />
    </div>
  );
};

/* ---------------- Site settings / contact / navigation ---------------- */

const SiteTab = ({ canEdit, canPublish }) => {
  const { user } = useAuth();
  const by = user?.email || 'admin';
  const settings = useSingleton('website_settings', 'site', DEFAULT_SETTINGS, (d, s) => ({
    ...d, ...s,
    contact: { ...d.contact, ...(s.contact || {}) },
    socials: { ...d.socials, ...(s.socials || {}) },
    footer: { ...d.footer, ...(s.footer || {}) },
    stats: s.stats?.length ? s.stats : d.stats,
  }));
  const nav = useSingleton('website_navigation', 'main', DEFAULT_NAVIGATION, (d, s) => ({
    items: Array.isArray(s.items) && s.items.length ? s.items : d.items,
  }));
  const [saving, setSaving] = useState(false);

  const d = settings.draft;
  const setContact = (k) => (e) => settings.setDraft((f) => ({ ...f, contact: { ...f.contact, [k]: e.target.value } }));
  const setSocial = (k) => (e) => settings.setDraft((f) => ({ ...f, socials: { ...f.socials, [k]: e.target.value } }));
  const setFooterF = (k) => (e) => settings.setDraft((f) => ({ ...f, footer: { ...f.footer, [k]: e.target.value } }));

  const saveDrafts = async () => {
    setSaving(true);
    try {
      await settings.saveDraft();
      await nav.saveDraft();
      toast.success('Site settings & navigation saved as draft');
      return true;
    } catch {
      toast.error('Could not save — please retry');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!(await saveDrafts())) return;
    setSaving(true);
    try {
      const sRow = settings.row ? { ...settings.row, draft_data: settings.draft } : null;
      const nRow = nav.row ? { ...nav.row, draft_data: nav.draft } : null;
      if (sRow) await publishCmsRow('website_settings', sRow, { entityType: 'settings', entityKey: 'site', entityLabel: 'Site Settings', createdBy: by });
      if (nRow) await publishCmsRow('website_navigation', nRow, { entityType: 'navigation', entityKey: 'main', entityLabel: 'Navigation', createdBy: by });
      toast.success('Site settings & navigation are live');
    } catch {
      toast.error('Publish failed — drafts are saved, please retry');
    } finally {
      setSaving(false);
    }
  };

  if (settings.loading && !d) return <LoadingState label="Loading site settings…" />;

  const navItems = nav.draft?.items || [];
  const patchNav = (idx, patch) => nav.setDraft((f) => ({ ...f, items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) }));
  const moveNav = (idx, dir) => nav.setDraft((f) => {
    const list = [...f.items];
    const [item] = list.splice(idx, 1);
    list.splice(idx + dir, 0, item);
    return { ...f, items: list };
  });

  return (
    <fieldset disabled={!canEdit || !d} className="space-y-5">
      <div className="card p-4 sm:p-6">
        <h3 className="font-playfair text-lg font-semibold text-ink mb-4">General</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Website Name"><input className="input-field" value={d.siteName || ''} onChange={(e) => settings.setDraft((f) => ({ ...f, siteName: e.target.value }))} /></Field>
          <Field label="Tagline"><input className="input-field" value={d.tagline || ''} onChange={(e) => settings.setDraft((f) => ({ ...f, tagline: e.target.value }))} /></Field>
          <ImageUrlField label="Website Logo" hint="Replaces the header/footer logo everywhere. Leave empty to use /logo.png, then the script wordmark." value={d.logoUrl} onChange={(v) => settings.setDraft((f) => ({ ...f, logoUrl: v }))} />
          <ImageUrlField label="Favicon" value={d.faviconUrl} onChange={(v) => settings.setDraft((f) => ({ ...f, faviconUrl: v }))} />
        </div>

        <h4 className="font-playfair font-semibold text-ink mt-7 mb-3">Homepage Statistics</h4>
        <div className="grid sm:grid-cols-2 gap-3">
          {(d.stats || []).map((stat, i) => (
            <div key={i} className="flex gap-2 items-end">
              <Field label={`Stat ${i + 1} value`} className="w-32">
                <input className="input-field" value={stat.value} onChange={(e) => settings.setDraft((f) => ({ ...f, stats: f.stats.map((s, j) => (j === i ? { ...s, value: e.target.value } : s)) }))} />
              </Field>
              <Field label="Label" className="flex-1">
                <input className="input-field" value={stat.label} onChange={(e) => settings.setDraft((f) => ({ ...f, stats: f.stats.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)) }))} />
              </Field>
              <IconButton title="Remove stat" danger onClick={() => settings.setDraft((f) => ({ ...f, stats: f.stats.filter((_, j) => j !== i) }))}><Trash2 size={15} /></IconButton>
            </div>
          ))}
        </div>
        <button type="button" className="btn-secondary !px-3.5 !py-1.5 text-xs mt-3" onClick={() => settings.setDraft((f) => ({ ...f, stats: [...f.stats, { value: '0', label: 'New Stat' }] }))}>
          <Plus size={13} /> Add statistic
        </button>
      </div>

      <div className="grid xl:grid-cols-2 gap-5 items-start">
        <div className="card p-4 sm:p-6">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-4 flex items-center gap-2"><Phone size={17} className="text-rosegold-500" /> Contact Information</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Phone Number"><input className="input-field" value={d.contact.phone} onChange={setContact('phone')} /></Field>
            <Field label="WhatsApp Number"><input className="input-field" value={d.contact.whatsapp} onChange={setContact('whatsapp')} placeholder="+92300…" /></Field>
            <Field label="Email"><input className="input-field" value={d.contact.email} onChange={setContact('email')} /></Field>
            <Field label="City"><input className="input-field" value={d.contact.city} onChange={setContact('city')} /></Field>
            <Field label="Street Address" className="sm:col-span-2"><input className="input-field" value={d.contact.address} onChange={setContact('address')} /></Field>
            <Field label="Business Hours"><input className="input-field" value={d.contact.hours} onChange={setContact('hours')} /></Field>
            <Field label="Hours Note"><input className="input-field" value={d.contact.hoursNote} onChange={setContact('hoursNote')} /></Field>
            <Field label="Google Maps Embed URL" className="sm:col-span-2" hint="Paste a Google Maps embed शेयर URL (maps.google.com/maps?q=…&output=embed) or a maps link">
              <input className="input-field" value={d.contact.mapUrl} onChange={setContact('mapUrl')} />
            </Field>
          </div>

          <h3 className="font-playfair text-lg font-semibold text-ink mt-7 mb-4 flex items-center gap-2"><Globe size={17} className="text-rosegold-500" /> Social Media</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            {Object.keys(DEFAULT_SETTINGS.socials).map((key) => (
              <Field key={key} label={key.charAt(0).toUpperCase() + key.slice(1)}>
                <input className="input-field" value={d.socials[key] || ''} onChange={setSocial(key)} placeholder={`https://${key}.com/…`} />
              </Field>
            ))}
          </div>

          <h3 className="font-playfair text-lg font-semibold text-ink mt-7 mb-4">Footer</h3>
          <div className="grid gap-4">
            <Field label="Footer Blurb"><textarea className="input-field" rows={3} value={d.footer.blurb} onChange={setFooterF('blurb')} /></Field>
            <Field label="Copyright Line (optional)" hint="Leave empty for the automatic © year + website name line">
              <input className="input-field" value={d.footer.copyright} onChange={setFooterF('copyright')} placeholder="© 2026 Events by Khadija…" />
            </Field>
          </div>
        </div>

        <div className="card p-4 sm:p-6">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-1">Header Navigation</h3>
          <p className="text-xs text-stone-400 mb-4">Order, labels and visibility in the public header &amp; footer.</p>
          <div className="space-y-2.5">
            {navItems.map((item, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl border border-champagne-200 bg-beige/40 px-3 py-2.5">
                <span className="text-xs font-semibold text-stone-400 w-5">{i + 1}.</span>
                <input className="input-field !py-2 !px-3 flex-1 min-w-0" value={item.label} onChange={(e) => patchNav(i, { label: e.target.value })} placeholder="Label" />
                <input className="input-field !py-2 !px-3 w-36 shrink-0" value={item.path} onChange={(e) => patchNav(i, { path: e.target.value })} placeholder="/path" />
                <label className="flex items-center gap-1.5 text-xs text-stone-500 shrink-0">
                  <input type="checkbox" checked={item.visible !== false} onChange={(e) => patchNav(i, { visible: e.target.checked })} className="accent-[#B98F3E] h-4 w-4" /> Show
                </label>
                <button type="button" className="text-stone-400 hover:text-primary-600 p-1" disabled={i === 0} onClick={() => moveNav(i, -1)} title="Move up"><ArrowUp size={14} /></button>
                <button type="button" className="text-stone-400 hover:text-primary-600 p-1" disabled={i === navItems.length - 1} onClick={() => moveNav(i, 1)} title="Move down"><ArrowDown size={14} /></button>
                <button type="button" className="text-red-400 hover:text-red-600 p-1" title="Remove link" onClick={() => nav.setDraft((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="btn-secondary !px-3.5 !py-1.5 text-xs mt-3" onClick={() => nav.setDraft((f) => ({ ...f, items: [...f.items, { label: 'New Link', path: '/page/new-page', visible: true }] }))}>
            <Plus size={13} /> Add navigation link
          </button>
          <p className="text-xs text-stone-400 mt-4 leading-relaxed flex gap-1.5"><Info size={13} className="shrink-0 mt-0.5" /> Tip: link new CMS pages as <span className="text-ink">/page/&lt;slug&gt;</span>. Dedicated pages live at /about, /services, /gallery, /contact, /packages.</p>
        </div>
      </div>

      <div className="card p-4 sm:p-5 flex flex-wrap items-center gap-3">
        <PublishButtons onSaveDraft={saveDrafts} onPublish={publish} saving={saving} canPublish={canPublish} publishLabel="Publish Site Settings" />
        <span className="text-xs text-stone-400">Publishes site settings, contact/social, footer and navigation together.</span>
      </div>
    </fieldset>
  );
};

/* ---------------- Theme ---------------- */

const ThemeTab = ({ canEdit, canPublish }) => {
  const { user } = useAuth();
  const by = user?.email || 'admin';
  const theme = useSingleton('website_themes', 'main', DEFAULT_THEME);
  const [saving, setSaving] = useState(false);
  const d = theme.draft;

  const saveDraft = async () => {
    setSaving(true);
    try {
      await theme.saveDraft();
      toast.success('Theme draft saved');
      return true;
    } catch {
      toast.error('Could not save theme draft');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!(await saveDraft())) return;
    setSaving(true);
    try {
      const row = theme.row ? { ...theme.row, draft_data: theme.draft } : await theme.saveDraft();
      await publishCmsRow('website_themes', row, { entityType: 'theme', entityKey: 'main', entityLabel: 'Website Theme', createdBy: by });
      toast.success('Theme published — public site updated');
    } catch {
      toast.error('Publish failed — please retry');
    } finally {
      setSaving(false);
    }
  };

  if (theme.loading && !d) return <LoadingState label="Loading theme…" />;
  if (!d) return null;

  const colorField = (key, label) => (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" value={d[key] || '#B98F3E'} onChange={(e) => theme.setDraft((f) => ({ ...f, [key]: e.target.value }))} className="h-11 w-14 rounded-xl border border-champagne-300 bg-white p-1 cursor-pointer shrink-0" />
        <input className="input-field" value={d[key] || ''} onChange={(e) => theme.setDraft((f) => ({ ...f, [key]: e.target.value }))} placeholder="#B98F3E" />
      </div>
    </Field>
  );

  return (
    <fieldset disabled={!canEdit} className="grid xl:grid-cols-2 gap-5 items-start">
      <div className="card p-4 sm:p-6 space-y-4">
        <h3 className="font-playfair text-lg font-semibold text-ink flex items-center gap-2"><Palette size={18} className="text-rosegold-500" /> Colors &amp; Fonts</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          {colorField('primary', 'Primary Color (gold buttons & accents)')}
          {colorField('accent', 'Accent Color (rose highlights)')}
          {colorField('background', 'Page Background')}
          <Field label="Header Style">
            <select className="input-field" value={d.headerStyle || 'classic'} onChange={(e) => theme.setDraft((f) => ({ ...f, headerStyle: e.target.value }))}>
              <option value="classic">Classic — shadow bar + phone + Contact button</option>
              <option value="minimal">Minimal — flat bar, button shows phone</option>
            </select>
          </Field>
          <Field label="Heading Font">
            <select className="input-field" value={d.headingFont} onChange={(e) => theme.setDraft((f) => ({ ...f, headingFont: e.target.value }))}>
              {FONTS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Body Font">
            <select className="input-field" value={d.bodyFont} onChange={(e) => theme.setDraft((f) => ({ ...f, bodyFont: e.target.value }))}>
              {FONTS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Button Style">
            <select className="input-field" value={d.buttonStyle} onChange={(e) => theme.setDraft((f) => ({ ...f, buttonStyle: e.target.value }))}>
              <option value="pill">Pill (fully rounded)</option>
              <option value="rounded">Rounded</option>
              <option value="sharp">Soft square</option>
            </select>
          </Field>
        </div>
        <p className="text-xs text-stone-400 leading-relaxed">Logo &amp; favicon live under “Site, Contact &amp; Nav”. Theme changes apply to the public website only, after publishing — the admin panel keeps its brand styling.</p>
        <PublishButtons onSaveDraft={saveDraft} onPublish={publish} saving={saving} canPublish={canPublish} publishLabel="Publish Theme" />
      </div>

      <div className="card p-4 sm:p-6">
        <h3 className="font-playfair text-lg font-semibold text-ink mb-4">Live preview (draft)</h3>
        <div className="cms-public rounded-2xl border border-champagne-200 overflow-hidden" style={{ background: d.background, fontFamily: FONTS.includes(d.bodyFont) ? `'${d.bodyFont}', sans-serif` : undefined, ['--cms-primary']: d.primary, ['--cms-accent']: d.accent, ['--cms-btn-radius']: d.buttonStyle === 'pill' ? '9999px' : d.buttonStyle === 'rounded' ? '0.9rem' : '0.25rem' }}>
          <div className="px-5 py-4 bg-white/80 border-b border-champagne-200 flex items-center justify-between">
            <span className="font-script text-2xl" style={{ color: d.accent, fontFamily: FONTS.includes(d.headingFont) ? `'${d.headingFont}', serif` : undefined }}>Events by Khadija</span>
            <span className="hidden sm:flex gap-4 text-sm text-stone-500"><span>Home</span><span>Services</span><span>Gallery</span></span>
          </div>
          <div className="px-5 py-10 text-center">
            <h4 className="text-3xl font-semibold text-ink mb-3" style={{ fontFamily: FONTS.includes(d.headingFont) ? `'${d.headingFont}', serif` : undefined }}>Creating Unforgettable Events</h4>
            <p className="text-stone-500 text-sm mb-6 max-w-md mx-auto">Preview updates instantly as you edit — publish to apply it to the real website.</p>
            <span className="inline-flex px-7 py-3 text-white text-sm font-semibold shadow-gold" style={{ background: `linear-gradient(90deg, ${d.primary}, ${d.accent})`, borderRadius: d.buttonStyle === 'pill' ? '9999px' : d.buttonStyle === 'rounded' ? '0.9rem' : '0.25rem' }}>
              Contact Us
            </span>
            <span className="inline-flex px-7 py-3 text-sm font-semibold border ml-3 bg-ivory text-ink" style={{ borderColor: d.primary, borderRadius: d.buttonStyle === 'pill' ? '9999px' : d.buttonStyle === 'rounded' ? '0.9rem' : '0.25rem' }}>Explore Services</span>
          </div>
        </div>
      </div>
    </fieldset>
  );
};

/* ---------------- Packages ---------------- */

const PackagesTab = ({ canEdit }) => {
  const { rows: packages, loading, create, update, remove } = useCollection('service_packages');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const blank = { name: '', description: '', price: '', discount_percent: 0, featuresText: '', includedText: '', image_url: '', featured: false, is_active: true, sort_order: 99, status: 'published' };
  const [form, setForm] = useState(blank);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const openCreate = () => { setEditing(null); setForm({ ...blank, sort_order: packages.length + 1 }); setFormOpen(true); };
  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '', description: p.description || '', price: p.price ?? '', discount_percent: p.discount_percent ?? 0,
      featuresText: (p.features || []).join('\n'), includedText: (p.included_services || []).join('\n'),
      image_url: p.image_url || '', featured: Boolean(p.featured), is_active: p.is_active !== false,
      sort_order: p.sort_order ?? 99, status: p.status || 'published',
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Package name is required');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), description: form.description,
        price: Math.max(toNum(form.price), 0),
        discount_percent: Math.min(Math.max(toNum(form.discount_percent), 0), 100),
        features: form.featuresText.split('\n').map((x) => x.trim()).filter(Boolean),
        included_services: form.includedText.split('\n').map((x) => x.trim()).filter(Boolean),
        image_url: form.image_url, featured: Boolean(form.featured), is_active: Boolean(form.is_active),
        sort_order: toNum(form.sort_order) || 99, status: form.status,
      };
      if (editing) await update(editing.id, payload);
      else await create(payload);
      toast.success(editing ? 'Package updated — live on the website' : 'Package added — live on the website');
      setFormOpen(false);
    } catch {
      toast.error('Could not save this package');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Package deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this package');
    } finally {
      setDeleting(false);
    }
  };

  const sorted = [...packages].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <span className="text-sm text-stone-500">{packages.length} package{packages.length === 1 ? '' : 's'} · all prices PKR</span>
        {canEdit && <button type="button" className="btn-primary sm:ml-auto" onClick={openCreate}><Plus size={16} /> Add Package</button>}
      </div>
      {loading ? <LoadingState label="Loading packages…" /> : sorted.length ? (
        <div className="grid md:grid-cols-3 gap-5">
          {sorted.map((p) => {
            const base = toNum(p.price);
            const disc = Math.min(Math.max(toNum(p.discount_percent), 0), 100);
            const final = Math.round(base * (1 - disc / 100) * 100) / 100;
            return (
              <div key={p.id} className={`card overflow-hidden ${p.featured ? '!border-primary-400 ring-1 ring-primary-300' : ''}`}>
                {p.image_url ? <img src={p.image_url} alt={p.name} className="h-36 w-full object-cover" /> : <div className="h-36 bg-beige flex items-center justify-center text-rosegold-300"><BadgePercent size={36} /></div>}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-playfair text-lg font-semibold text-ink">{p.name}</h3>
                    {p.featured && <Badge tone="bg-champagne-100 text-champagne-700">Featured</Badge>}
                  </div>
                  <p className="mt-1.5">
                    {disc > 0 && <span className="text-stone-400 line-through text-sm mr-2">{money(base)}</span>}
                    <span className="text-xl font-bold text-ink">{money(final)}</span>
                    {disc > 0 && <span className="ml-2 text-xs font-bold bg-rosegold-100 text-rosegold-700 px-2 py-0.5 rounded-full">-{disc}%</span>}
                    <span className="text-xs text-stone-400"> /event</span>
                  </p>
                  <p className="text-sm text-stone-500 mt-2 line-clamp-2">{p.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    <Badge tone={p.is_active !== false && p.status === 'published' ? 'bg-sage-100 text-sage-700' : 'bg-stone-100 text-stone-500'}>{p.is_active !== false && p.status === 'published' ? 'Live' : 'Hidden'}</Badge>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1.5 mt-4 pt-3 border-t border-champagne-100">
                      <IconButton title="Edit package" onClick={() => openEdit(p)}><Pencil size={15} /></IconButton>
                      <IconButton title="Delete package" danger onClick={() => setConfirmDelete(p)}><Trash2 size={15} /></IconButton>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={BadgePercent} title="No packages yet" message="Create your first event package with PKR pricing." />
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit Package' : 'Add Package'}
        onClose={() => setFormOpen(false)}
        size="3xl"
        footer={<><button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="button" className="btn-primary" disabled={saving} onClick={submit}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Package'}</button></>}
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <Field label="Package Name *"><input className="input-field" value={form.name} onChange={set('name')} placeholder="e.g. Premium" /></Field>
          <Field label="Price (PKR) *"><input type="number" min="0" step="1" className="input-field" value={form.price} onChange={set('price')} placeholder="350000" /></Field>
          <Field label="Discount (%)"><input type="number" min="0" max="100" step="1" className="input-field" value={form.discount_percent} onChange={set('discount_percent')} /></Field>
          <Field label="Display Order"><input type="number" className="input-field" value={form.sort_order} onChange={set('sort_order')} /></Field>
          <Field label="Description" className="sm:col-span-2"><textarea className="input-field" rows={2} value={form.description} onChange={set('description')} /></Field>
          <Field label="Features (one per line)" className="sm:col-span-2"><textarea className="input-field" rows={4} value={form.featuresText} onChange={set('featuresText')} placeholder={'Venue selection\nPremium decoration\nPhotography'} /></Field>
          <Field label="Included Services (one per line)" className="sm:col-span-2"><textarea className="input-field" rows={2} value={form.includedText} onChange={set('includedText')} placeholder="Optional — services bundled in this package" /></Field>
          <ImageUrlField label="Package Image" value={form.image_url} onChange={(v) => setForm((f) => ({ ...f, image_url: v }))} />
          <div className="grid grid-cols-2 gap-4 content-start">
            <Field label="Featured"><select className="input-field" value={String(form.featured)} onChange={(e) => setForm((f) => ({ ...f, featured: e.target.value === 'true' }))}><option value="false">No</option><option value="true">Yes — Most Popular</option></select></Field>
            <Field label="Status"><select className="input-field" value={form.status} onChange={set('status')}><option value="published">Published</option><option value="draft">Draft</option></select></Field>
            <label className="flex items-center gap-2 text-sm text-stone-600 sm:col-span-2"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} className="accent-[#B98F3E] h-4 w-4" /> Active on website</label>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(confirmDelete)} title="Delete Package" message={`Delete "${confirmDelete?.name || ''}"? It will disappear from the public Packages page.`} confirmLabel="Delete Package" danger loading={deleting} onCancel={() => setConfirmDelete(null)} onConfirm={doDelete} />
    </div>
  );
};

/* ---------------- Gallery & media ---------------- */

const GalleryTab = ({ canEdit }) => {
  const itemsColl = useCollection('gallery_items');
  const catsColl = useCollection('gallery_categories');
  const mediaColl = useCollection('website_media');
  const { user } = useAuth();
  const by = user?.email || 'admin';

  const [newCat, setNewCat] = useState('');
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const items = [...itemsColl.rows].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
  const categories = [...catsColl.rows].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
  const nextOrder = (itemsColl.rows.reduce((m, i) => Math.max(m, toNum(i.sort_order)), 0) + 1);

  const addCategory = async () => {
    const name = newCat.trim();
    if (!name) return toast.error('Category name is required');
    try {
      await catsColl.create({ name, slug: slugify(name), sort_order: categories.length + 1 });
      setNewCat('');
      toast.success('Gallery category added');
    } catch {
      toast.error('Could not add category');
    }
  };

  const onUploadFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const url = await fileToDataUrl(file);
        const isVideo = file.type.startsWith('video');
        const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Untitled';
        await itemsColl.create({
          title, description: '', media_type: isVideo ? 'video' : 'photo', media_url: url,
          category_name: categories[0]?.name || '', featured: false, is_published: true,
          status: 'published', sort_order: nextOrder + itemsColl.rows.length,
        });
        await mediaColl.create({ name: file.name, url, media_type: isVideo ? 'video' : 'photo', created_by: by }).catch(() => {});
      }
      toast.success(`${files.length} file${files.length === 1 ? '' : 's'} added to the gallery`);
    } catch {
      toast.error('Upload failed — please retry');
    } finally {
      setUploading(false);
    }
  };

  const addByUrl = async () => {
    const title = prompt('Title for this gallery item?');
    if (!title) return;
    const url = prompt('Image URL (or video URL / YouTube link)?');
    if (!url) return;
    const isVideo = /\.(mp4|webm|mov)/i.test(url) || url.includes('youtube') || url.includes('vimeo');
    try {
      await itemsColl.create({
        title, description: '', media_type: isVideo ? 'video' : 'photo', media_url: url,
        category_name: categories[0]?.name || '', featured: false, is_published: true,
        status: 'published', sort_order: nextOrder,
      });
      toast.success('Gallery item added');
    } catch {
      toast.error('Could not add this item');
    }
  };

  const moveItem = async (idx, dir) => {
    const a = items[idx];
    const b = items[idx + dir];
    if (!a || !b) return;
    try {
      await itemsColl.update(a.id, { sort_order: b.sort_order ?? 99 });
      await itemsColl.update(b.id, { sort_order: a.sort_order ?? 99 });
    } catch {
      toast.error('Could not reorder');
    }
  };

  const toggle = async (item, patch) => {
    try { await itemsColl.update(item.id, patch); } catch { toast.error('Could not update item'); }
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      title: item.title || '', description: item.description || '', media_url: item.media_url || '',
      media_type: item.media_type || 'photo', category_name: item.category_name || '',
      featured: Boolean(item.featured), is_published: item.is_published !== false,
    });
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Title is required');
    setSaving(true);
    try {
      await itemsColl.update(editing.id, { ...form, title: form.title.trim() });
      toast.success('Gallery item updated');
      setEditing(null);
    } catch {
      toast.error('Could not save changes');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await itemsColl.remove(confirmDelete.id);
      toast.success('Gallery item deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this item');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-4 sm:p-5">
        <h3 className="font-playfair font-semibold text-ink mb-3">Categories</h3>
        <div className="flex flex-wrap gap-2 mb-3">
          {categories.map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1.5 bg-beige border border-champagne-200 rounded-full pl-3.5 pr-1.5 py-1.5 text-sm text-ink">
              {cat.name}
              {canEdit && (
                <button type="button" title={`Delete category ${cat.name}`} className="text-stone-400 hover:text-red-500 p-0.5" onClick={async () => { try { await catsColl.remove(cat.id); toast.success('Category deleted'); } catch { toast.error('Could not delete category'); } }}>
                  <X size={13} />
                </button>
              )}
            </span>
          ))}
          {!categories.length && <span className="text-sm text-stone-400">No categories yet.</span>}
        </div>
        {canEdit && (
          <div className="flex gap-2 max-w-sm">
            <input className="input-field" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category name…" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }} />
            <button type="button" className="btn-secondary shrink-0" onClick={addCategory}><Plus size={15} /> Add</button>
          </div>
        )}
      </div>

      {canEdit && (
        <div className="card p-4 sm:p-5 flex flex-wrap items-center gap-3">
          <label className={`btn-primary cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
            <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload photos / videos'}
            <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={onUploadFiles} />
          </label>
          <button type="button" className="btn-secondary" onClick={addByUrl}><Plus size={15} /> Add by URL</button>
          <span className="text-xs text-stone-400">Multiple files supported. Uploaded media appears on the public Gallery immediately.</span>
        </div>
      )}

      {itemsColl.loading && !items.length ? (
        <LoadingState label="Loading gallery…" />
      ) : items.length ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item, idx) => (
            <div key={item.id} className="card overflow-hidden">
              <div className="h-40 bg-beige overflow-hidden relative">
                {item.media_type === 'video' ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-[#2E2118] text-ivory text-sm px-3 text-center">
                    <Eye size={20} className="mb-1.5 text-champagne-300" /> Video
                  </div>
                ) : (
                  <img src={item.media_url} alt={item.title || ''} loading="lazy" className="w-full h-full object-cover" />
                )}
                {item.featured && <span className="absolute top-2 left-2 bg-primary-600 text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase">Featured</span>}
                {item.is_published === false && <span className="absolute top-2 right-2 bg-stone-700 text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase">Hidden</span>}
              </div>
              <div className="p-3.5">
                <p className="text-sm font-medium text-ink truncate">{item.title || 'Untitled'}</p>
                <p className="text-xs text-stone-400">{item.category_name || 'No category'} · #{idx + 1}</p>
                {canEdit && (
                  <div className="flex items-center gap-1 mt-2.5 pt-2.5 border-t border-champagne-100">
                    <IconButton title="Edit item" onClick={() => openEdit(item)}><Pencil size={14} /></IconButton>
                    <IconButton title={item.is_published === false ? 'Publish' : 'Hide from website'} onClick={() => toggle(item, { is_published: item.is_published === false })}>{item.is_published === false ? <Eye size={14} /> : <EyeOff size={14} />}</IconButton>
                    <IconButton title="Move earlier" onClick={() => moveItem(idx, -1)}><ArrowUp size={14} /></IconButton>
                    <IconButton title="Move later" onClick={() => moveItem(idx, 1)}><ArrowDown size={14} /></IconButton>
                    <IconButton title="Delete item" danger onClick={() => setConfirmDelete(item)}><Trash2 size={14} /></IconButton>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={Images} title="Gallery is empty" message="Upload photos and videos — they will appear on the public Gallery page right away." />
      )}

      <Modal
        open={Boolean(editing)}
        title="Edit Gallery Item"
        onClose={() => setEditing(null)}
        footer={<><button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn-primary" disabled={saving} onClick={submitEdit}>{saving ? 'Saving…' : 'Save Changes'}</button></>}
      >
        {form && (
          <form onSubmit={submitEdit} className="grid sm:grid-cols-2 gap-4">
            <Field label="Title *"><input className="input-field" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
            <Field label="Category">
              <select className="input-field" value={form.category_name} onChange={(e) => setForm((f) => ({ ...f, category_name: e.target.value }))}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                {form.category_name && !categories.some((c) => c.name === form.category_name) && <option value={form.category_name}>{form.category_name}</option>}
              </select>
            </Field>
            <Field label="Description" className="sm:col-span-2"><textarea className="input-field" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
            <Field label="Media URL" className="sm:col-span-2"><input className="input-field" value={form.media_url} onChange={(e) => setForm((f) => ({ ...f, media_url: e.target.value }))} /></Field>
            <Field label="Type">
              <select className="input-field" value={form.media_type} onChange={(e) => setForm((f) => ({ ...f, media_type: e.target.value }))}>
                <option value="photo">Photo</option><option value="video">Video</option>
              </select>
            </Field>
            <Field label="Visibility">
              <select className="input-field" value={String(form.is_published)} onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.value === 'true' }))}>
                <option value="true">Published</option><option value="false">Hidden (draft)</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm text-stone-600 sm:col-span-2"><input type="checkbox" checked={form.featured} onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))} className="accent-[#B98F3E] h-4 w-4" /> Featured (used in homepage gallery preview)</label>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(confirmDelete)} title="Delete Gallery Item" message={`Delete "${confirmDelete?.title || 'this item'}" from the gallery?`} confirmLabel="Delete Item" danger loading={deleting} onCancel={() => setConfirmDelete(null)} onConfirm={doDelete} />
    </div>
  );
};

/* ---------------- Revisions ---------------- */

const RevisionsTab = ({ canEdit }) => {
  const { rows, loading, reload } = useCollection('website_revisions');
  const [restoring, setRestoring] = useState(null);

  const sorted = [...rows].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

  const restore = async (rev) => {
    setRestoring(rev.id);
    try {
      await restoreRevisionHelper(rev);
      toast.success('Revision restored into the draft — review it, then Publish to make it live');
      reload();
    } catch (err) {
      toast.error(err.message || 'Could not restore this revision');
    } finally {
      setRestoring(null);
    }
  };

  if (loading && !rows.length) return <LoadingState label="Loading publish history…" />;

  return (
    <div className="card overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-champagne-200">
        <h3 className="font-playfair text-lg font-semibold text-ink flex items-center gap-2"><History size={18} className="text-rosegold-500" /> Revision History</h3>
        <p className="text-sm text-stone-500 mt-1">Every publish (and unpublish) stores a full snapshot. Restoring copies it back into the draft — nothing goes live until you publish again.</p>
      </div>
      {sorted.length ? (
        <ul className="divide-y divide-champagne-100">
          {sorted.map((r) => (
            <li key={r.id} className="px-4 sm:px-5 py-4 flex flex-wrap items-center gap-3">
              <Badge tone={r.action === 'unpublish' ? 'bg-stone-200 text-stone-600' : 'bg-sage-100 text-sage-700'}>{r.action || 'publish'}</Badge>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{r.entity_label || r.entity_key}</p>
                <p className="text-xs text-stone-400">{r.entity_type} · {r.entity_key} · by {r.created_by || 'admin'}</p>
              </div>
              <span className="text-xs text-stone-400">{r.created_at ? new Date(r.created_at).toLocaleString() : ''}</span>
              {canEdit && (
                <button type="button" className="btn-secondary !px-3.5 !py-1.5 text-xs ml-auto" disabled={restoring === r.id} onClick={() => restore(r)}>
                  <RotateCcw size={13} /> {restoring === r.id ? 'Restoring…' : 'Restore to draft'}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={History} title="No revisions yet" message="Publish any page or setting and a restore point will appear here." />
      )}
    </div>
  );
};

/* ---------------- Page shell ---------------- */

const WebsiteCMS = () => {
  const [params, setParams] = useSearchParams();
  const { can } = usePermissions();
  const canEdit = can('edit_website');
  const canPublish = can('publish_website');
  const active = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'overview';
  const [seeded, setSeeded] = useState(false);

  // Seed default content first so every tab mounts with live data.
  useEffect(() => {
    let cancelled = false;
    ensureCmsSeeded()
      .then(() => { if (!cancelled) setSeeded(true); })
      .catch(() => { if (!cancelled) setSeeded(true); });
    return () => { cancelled = true; };
  }, []);

  const goTab = (key) => setParams(key === 'overview' ? {} : { tab: key }, { replace: true });

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Website CMS"
        subtitle="Edit the complete public website from here — pages, homepage, services, packages, gallery, theme, contact & SEO. Drafts stay private until published (all prices in PKR)."
        actions={(
          <a href="/" target="_blank" rel="noreferrer" className="btn-secondary"><Globe size={15} /> View live site</a>
        )}
      />

      {!canEdit && (
        <div className="card !border-rosegold-200 bg-rosegold-50/60 p-4 sm:p-5 mb-5 flex gap-3 items-start">
          <Info size={18} className="text-rosegold-600 shrink-0 mt-0.5" />
          <p className="text-sm text-stone-600 leading-relaxed">
            Your role can view the CMS but cannot edit website content (permission <span className="font-medium text-ink">edit_website</span> is off).
            Ask a Super Admin to enable it under Roles &amp; Permissions. Publishing additionally requires <span className="font-medium text-ink">publish_website</span>.
          </p>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-2 mb-5 -mx-1 px-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => goTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium border whitespace-nowrap transition-colors ${isActive ? 'bg-primary-500 text-white border-primary-500 shadow-gold' : 'bg-white text-ink border-champagne-300 hover:bg-beige'}`}
            >
              <Icon size={16} /> {tab.label}
            </button>
          );
        })}
      </div>

      {!seeded ? (
        <LoadingState label="Preparing your website content…" />
      ) : (
        <>
          {active === 'overview' && <OverviewTab goTab={goTab} canPublish={canPublish} />}
          {active === 'pages' && <PagesTab canEdit={canEdit} canPublish={canPublish} />}
          {active === 'site' && <SiteTab canEdit={canEdit} canPublish={canPublish} />}
          {active === 'theme' && <ThemeTab canEdit={canEdit} canPublish={canPublish} />}
          {active === 'services' && (
            <div className="card p-4 sm:p-6">
              <ServicesManager readOnly={!canEdit} />
              <p className="text-xs text-stone-400 mt-4 leading-relaxed flex items-center gap-1.5"><Check size={13} className="text-sage-600" /> Published + active services appear on the public website and homepage instantly. Prices display in PKR (Rs.).</p>
            </div>
          )}
          {active === 'packages' && <PackagesTab canEdit={canEdit} />}
          {active === 'gallery' && <GalleryTab canEdit={canEdit} />}
          {active === 'revisions' && <RevisionsTab canEdit={canEdit} />}
        </>
      )}
    </div>
  );
};

export default WebsiteCMS;
