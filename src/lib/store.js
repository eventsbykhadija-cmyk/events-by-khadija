import { useCallback, useEffect, useState } from 'react';
import { supabase, supabaseUrl, supabaseAnonKey } from './supabase';
import { normalizeExpense, toNum } from './finance';

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('placeholder'),
);

/** Collection -> Supabase table. Field names are snake_case everywhere so the
    same row shape works in local mode and against Postgres. */
export const COLLECTIONS = {
  clients: 'clients',
  events: 'events',
  expenses: 'expenses',
  expense_categories: 'expense_categories',
  vendors: 'vendors',
  vendor_payments: 'vendor_payments',
  client_payments: 'client_payments',
  staff: 'staff',
  inventory: 'inventory',
  tasks: 'tasks',
  inquiries: 'inquiries',
  quotations: 'quotations',
  services: 'services',
  testimonials: 'testimonials',
  contact_messages: 'contact_messages',
  // Website CMS
  website_settings: 'website_settings',
  website_navigation: 'website_navigation',
  website_themes: 'website_themes',
  website_seo: 'website_seo',
  website_pages: 'website_pages',
  website_revisions: 'website_revisions',
  website_media: 'website_media',
  service_packages: 'service_packages',
  gallery_categories: 'gallery_categories',
  gallery_items: 'gallery_items',
};

export const DEFAULT_EXPENSE_CATEGORIES = [
  ['Venue Booking', ['Hall rent', 'Advance', 'Damage deposit']],
  ['Catering & Food', ['Food', 'Drinks', 'Dessert', 'Service staff']],
  ['Decoration', ['Stage decor', 'Table decor', 'Backdrop', 'Lighting decor']],
  ['Flowers', ['Bouquets', 'Stage flowers', 'Table flowers']],
  ['Photography', ['Photographer', 'Photo booth', 'Album']],
  ['Videography', ['Videographer', 'Drone', 'Highlight film']],
  ['Sound System', ['Speakers', 'Microphones', 'DJ']],
  ['Lighting', ['Stage lights', 'Ambient lighting', 'LED walls']],
  ['Stage Setup', ['Stage', 'Ramp', 'Backdrop structure']],
  ['Furniture & Equipment', ['Tables', 'Chairs', 'Tents', 'Generator']],
  ['Transportation', ['Vehicle hire', 'Fuel', 'Logistics']],
  ['Accommodation', ['Hotel rooms', 'Guest house']],
  ['Staff Salaries', ['Event staff', 'Casual labor', 'Overtime']],
  ['Security', ['Guards', 'Crowd control']],
  ['Printing & Stationery', ['Invitations', 'Banners', 'Signage']],
  ['Marketing & Advertising', ['Social media', 'Print ads']],
  ['Entertainment', ['Live band', 'DJ', 'Performers']],
  ['Gifts', ['Client gifts', 'Guest favors']],
  ['Electricity & Generator', ['Generator hire', 'Fuel', 'Electrician']],
  ['Miscellaneous', ['Other']],
];

const uid = () =>
  (crypto?.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

const CODE_PREFIX = {
  events: 'EVT',
  expenses: 'EXP',
  clients: 'CLT',
  vendors: 'VND',
  staff: 'STF',
  inventory: 'INV',
  client_payments: 'PAY',
  quotations: 'QUO',
  inquiries: 'INQ',
};

function nextCode(collection, rows) {
  const prefix = CODE_PREFIX[collection];
  if (!prefix) return null;
  const key = collection === 'events' ? 'event_code' : collection === 'expenses' ? 'expense_code' : null;
  let max = 0;
  for (const r of rows) {
    const val = (key && r[key]) || r.code || '';
    const m = String(val).match(/(\d+)\s*$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

/** Keep legacy/public column mirrors in sync (customer_name, amount, ...). */
function applyMirrors(collection, row) {
  const next = { ...row };
  if (collection === 'events') {
    next.customer_name = next.client_name || next.customer_name || '';
    next.event_location = next.venue_name || next.event_location || '';
    next.total_budget = toNum(next.budget ?? next.total_budget);
    if (next.event_code && !next.event_id) next.event_id = next.event_code;
  }
  if (collection === 'expenses') {
    Object.assign(next, {});
    const normalized = normalizeExpense(next);
    Object.assign(next, normalized);
    if (next.expense_code && !next.expense_id) next.expense_id = next.expense_code;
  }
  if (collection === 'inventory') {
    next.name = next.item_name || next.name || '';
    next.total_quantity = toNum(next.total_quantity ?? next.quantity_available ?? 0);
    next.available_quantity = Math.max(next.total_quantity - toNum(next.quantity_used), 0);
    next.quantity_available = next.available_quantity;
    if (next.item_id && !next.item_code) next.item_code = next.item_id;
  }
  if (collection === 'staff') {
    if (next.staff_code && !next.staff_id) next.staff_id = next.staff_code;
  }
  if (collection === 'vendors') {
    if (next.vendor_code && !next.vendor_id) next.vendor_id = next.vendor_code;
    next.company_name = next.company_name || next.vendor_name || '';
    next.service_type = next.service_type || next.category || '';
  }
  if (collection === 'clients') {
    if (next.client_code && !next.customer_id) next.customer_id = next.client_code;
  }
  if (collection === 'testimonials') {
    // legacy public page filters on is_approved
    next.is_approved = next.is_published !== false;
  }
  if (collection === 'services') {
    if (!next.slug && next.name) {
      next.slug = String(next.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }
    next.price_starting = toNum(next.price_starting ?? next.price);
  }
  if (collection === 'gallery_items') {
    if (!next.media_type) next.media_type = 'photo';
    if (next.media_type === 'photo' && next.is_published === undefined) next.is_published = true;
  }
  return next;
}

const lsKey = (collection) => `ebk_store_${collection}_v1`;

function readLocal(collection) {
  try {
    const raw = localStorage.getItem(lsKey(collection));
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function writeLocal(collection, rows) {
  try {
    localStorage.setItem(lsKey(collection), JSON.stringify(rows));
  } catch (err) {
    console.error('Local store quota exceeded', err);
    throw new Error('Storage is full — remove large attachments (receipts/documents) and try again.');
  }
}

function seedCategoriesLocal() {
  const existing = readLocal('expense_categories');
  if (existing.length) return existing;
  const seeded = DEFAULT_EXPENSE_CATEGORIES.map(([name, subcategories]) => ({
    id: uid(),
    name,
    subcategories,
    is_predefined: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));
  writeLocal('expense_categories', seeded);
  return seeded;
}

async function supabaseList(collection) {
  const table = COLLECTIONS[collection];
  const { data, error } = await supabase.from(table).select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function listCollection(collection) {
  if (collection === 'expense_categories' && !isSupabaseConfigured) {
    return seedCategoriesLocal();
  }
  if (isSupabaseConfigured) {
    try {
      const rows = await supabaseList(collection);
      writeLocal(collection, rows);
      return rows;
    } catch (err) {
      console.warn(`[store] Supabase read failed for ${collection}, using local cache`, err);
    }
  }
  return readLocal(collection);
}

async function supabaseCreate(collection, row) {
  const table = COLLECTIONS[collection];
  const { data, error } = await supabase.from(table).insert([row]).select('*').single();
  if (error) throw error;
  return data;
}

async function supabaseUpdate(collection, id, patch) {
  const table = COLLECTIONS[collection];
  const { data, error } = await supabase.from(table).update(patch).eq('id', id).select('*').single();
  if (error) throw error;
  return data;
}

async function supabaseRemove(collection, id) {
  const table = COLLECTIONS[collection];
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
}

export async function createRecord(collection, row) {
  const localRows = readLocal(collection);
  const prepared = applyMirrors(collection, {
    ...row,
    id: row.id || uid(),
    created_at: row.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  if (collection === 'events' && !prepared.event_code) {
    prepared.event_code = nextCode(collection, localRows);
    prepared.event_id = prepared.event_id || prepared.event_code;
  }
  if (collection === 'expenses' && !prepared.expense_code) {
    prepared.expense_code = nextCode(collection, localRows);
    prepared.expense_id = prepared.expense_id || prepared.expense_code;
  }
  const codeField = { clients: 'client_code', vendors: 'vendor_code', staff: 'staff_code', inventory: 'item_code', client_payments: 'payment_code', quotations: 'quotation_id', inquiries: 'inquiry_id' }[collection];
  if (collection === 'inventory' && !prepared.item_id) prepared.item_id = prepared.item_code || nextCode(collection, localRows);
  if (codeField && !prepared[codeField] && CODE_PREFIX[collection]) {
    prepared[codeField] = nextCode(collection, localRows);
  }

  let saved = prepared;
  if (isSupabaseConfigured) {
    try {
      saved = applyMirrors(collection, await supabaseCreate(collection, prepared));
    } catch (err) {
      console.warn(`[store] Supabase create failed for ${collection}, saved locally`, err);
    }
  }
  const rows = readLocal(collection);
  const idx = rows.findIndex((r) => r.id === saved.id);
  if (idx >= 0) rows[idx] = saved;
  else rows.unshift(saved);
  writeLocal(collection, rows);
  return saved;
}

export async function bulkCreateRecords(collection, rowsIn) {
  const created = [];
  for (const row of rowsIn) {
    // sequential: codes must increment against latest local rows
    created.push(await createRecord(collection, row));
  }
  return created;
}

export async function updateRecord(collection, id, patch) {
  const rows = readLocal(collection);
  const current = rows.find((r) => r.id === id) || { id };
  const prepared = applyMirrors(collection, { ...current, ...patch, id, updated_at: new Date().toISOString() });

  let saved = prepared;
  if (isSupabaseConfigured) {
    try {
      const { id: _omit, ...rest } = prepared;
      saved = applyMirrors(collection, await supabaseUpdate(collection, id, rest));
    } catch (err) {
      console.warn(`[store] Supabase update failed for ${collection}, saved locally`, err);
    }
  }
  const nextRows = readLocal(collection);
  const idx = nextRows.findIndex((r) => r.id === id);
  if (idx >= 0) nextRows[idx] = saved;
  else nextRows.unshift(saved);
  writeLocal(collection, nextRows);
  return saved;
}

export async function removeRecord(collection, id) {
  if (isSupabaseConfigured) {
    try {
      await supabaseRemove(collection, id);
    } catch (err) {
      console.warn(`[store] Supabase delete failed for ${collection}, removed locally`, err);
    }
  }
  writeLocal(collection, readLocal(collection).filter((r) => r.id !== id));
}

export function useCollection(collection) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listCollection(collection);
      setRows(data);
      setError(null);
    } catch (err) {
      setError(err);
      setRows(readLocal(collection));
    } finally {
      setLoading(false);
    }
  }, [collection]);

  useEffect(() => {
    reload();
  }, [reload]);

  const create = useCallback(async (row) => {
    const saved = await createRecord(collection, row);
    setRows((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    return saved;
  }, [collection]);

  const update = useCallback(async (id, patch) => {
    const saved = await updateRecord(collection, id, patch);
    setRows((prev) => prev.map((r) => (r.id === id ? saved : r)));
    return saved;
  }, [collection]);

  const remove = useCallback(async (id) => {
    await removeRecord(collection, id);
    setRows((prev) => prev.filter((r) => r.id !== id));
  }, [collection]);

  const bulkCreate = useCallback(async (newRows) => {
    const created = await bulkCreateRecords(collection, newRows);
    setRows((prev) => [...created, ...prev]);
    return created;
  }, [collection]);

  return { rows, loading, error, reload, create, update, remove, bulkCreate, setRows };
}

export function useCollections(names) {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const entries = await Promise.all(
      names.map(async (name) => [name, await listCollection(name).catch(() => readLocal(name))]),
    );
    setData(Object.fromEntries(entries));
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names.join(',')]);

  useEffect(() => {
    reload();
  }, [reload]);

  const refreshOne = useCallback(async (name) => {
    const rows = await listCollection(name).catch(() => readLocal(name));
    setData((prev) => ({ ...prev, [name]: rows }));
    return rows;
  }, []);

  return { data, loading, reload, refreshOne };
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function readNotificationIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem('ebk_read_notifications') || '[]'));
  } catch {
    return new Set();
  }
}

export function markNotificationsRead(ids) {
  const current = readNotificationIds();
  ids.forEach((id) => current.add(id));
  localStorage.setItem('ebk_read_notifications', JSON.stringify([...current]));
}
