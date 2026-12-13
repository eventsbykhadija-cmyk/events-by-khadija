import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Pencil, Trash2, ChevronLeft, ChevronRight,
  CalendarDays, CheckCircle2, Clock, AlertTriangle, ListTodo,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCollection, useCollections } from '../../lib/store';
import { fmtDate, toNum, toneFor, todayISO } from '../../lib/finance';
import {
  PageHeader, Modal, ConfirmDialog, Field, Badge, EmptyState, LoadingState,
  Pagination, IconButton, SearchBox, StatCard, Th, sortRows, nextSort,
} from '../../components/admin/AdminUI';

const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];
const PAGE_SIZE = 10;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const blankTask = {
  title: '', description: '', due_date: todayISO(), priority: 'Medium',
  status: 'Pending', event_id: '', staff_id: '',
};

const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const CalendarTasks = () => {
  const { rows: tasks, loading, create, update, remove } = useCollection('tasks');
  const { data } = useCollections(['events', 'staff']);
  const events = data.events || [];
  const staff = data.staff || [];

  const [cursor, setCursor] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [eventFilter, setEventFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'due_date', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankTask);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const eventName = (id) => events.find((e) => e.id === id)?.name || '';
  const staffName = (id) => {
    const s = staff.find((x) => x.id === id);
    return s ? (s.full_name || s.name || '') : '';
  };

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      if (!ev.event_date) continue;
      const day = String(ev.event_date).slice(0, 10);
      if (!map.has(day)) map.set(day, []);
      map.get(day).push(ev);
    }
    return map;
  }, [events]);

  const tasksByDay = useMemo(() => {
    const map = new Map();
    for (const t of tasks) {
      if (!t.due_date) continue;
      const day = String(t.due_date).slice(0, 10);
      if (!map.has(day)) map.set(day, []);
      map.get(day).push(t);
    }
    return map;
  }, [tasks]);

  const calendarCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
    return cells;
  }, [cursor]);

  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const moveMonth = (delta) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  const goToday = () => {
    const n = new Date();
    setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
    setSelectedDay(todayISO());
  };

  const stats = useMemo(() => {
    const today = todayISO();
    const week = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return {
      overdue: tasks.filter((t) => t.status !== 'Completed' && t.due_date && String(t.due_date).slice(0, 10) < today).length,
      dueToday: tasks.filter((t) => t.status !== 'Completed' && String(t.due_date || '').slice(0, 10) === today).length,
      dueWeek: tasks.filter((t) => t.status !== 'Completed' && t.due_date && String(t.due_date).slice(0, 10) > today && String(t.due_date).slice(0, 10) <= week).length,
      upcomingEvents: events.filter((e) => e.event_date && String(e.event_date).slice(0, 10) >= today && String(e.event_date).slice(0, 10) <= week && e.status !== 'Completed' && e.status !== 'Cancelled').length,
      completedPct: tasks.length ? Math.round((tasks.filter((t) => t.status === 'Completed').length / tasks.length) * 100) : 0,
    };
  }, [tasks, events]);

  const dayEvents = eventsByDay.get(selectedDay) || [];
  const dayTasks = tasksByDay.get(selectedDay) || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = tasks;
    if (statusFilter !== 'All') list = list.filter((t) => t.status === statusFilter);
    if (priorityFilter !== 'All') list = list.filter((t) => t.priority === priorityFilter);
    if (eventFilter !== 'All') list = list.filter((t) => t.event_id === eventFilter);
    if (q) list = list.filter((t) => [t.title, t.description, eventName(t.event_id), staffName(t.staff_id)].some((v) => String(v || '').toLowerCase().includes(q)));
    return sortRows(list, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, search, statusFilter, priorityFilter, eventFilter, sort, events, staff]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openCreate = (preset = {}) => {
    setEditing(null);
    setForm({ ...blankTask, due_date: selectedDay || todayISO(), ...preset });
    setFormOpen(true);
  };
  const openEdit = (task) => {
    setEditing(task);
    setForm({
      title: task.title || '', description: task.description || '',
      due_date: task.due_date ? String(task.due_date).slice(0, 10) : todayISO(),
      priority: task.priority || 'Medium', status: task.status || 'Pending',
      event_id: task.event_id || '', staff_id: task.staff_id || '',
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Task title is required');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description,
        due_date: form.due_date || null,
        priority: form.priority,
        status: form.status,
        event_id: form.event_id || null,
        staff_id: form.staff_id || null,
      };
      if (editing) await update(editing.id, payload);
      else await create(payload);
      toast.success(editing ? 'Task updated' : 'Task added');
      setFormOpen(false);
    } catch {
      toast.error('Could not save this task');
    } finally {
      setSaving(false);
    }
  };

  const cycleStatus = async (task) => {
    const next = task.status === 'Pending' ? 'In Progress' : task.status === 'In Progress' ? 'Completed' : 'Pending';
    try {
      await update(task.id, { status: next });
      toast.success(`"${task.title}" → ${next}`);
    } catch {
      toast.error('Could not update this task');
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await remove(confirmDelete.id);
      toast.success('Task deleted');
      setConfirmDelete(null);
    } catch {
      toast.error('Could not delete this task');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <LoadingState label="Loading calendar…" />
      </div>
    );
  }

  const today = todayISO();

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Calendar & Tasks"
        subtitle="Event days, deadlines and team to-dos in one place."
        actions={
          <button type="button" className="btn-primary" onClick={() => openCreate()}>
            <Plus size={17} /> New Task
          </button>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-5">
        <StatCard label="Overdue Tasks" value={stats.overdue} sub="Past due & not completed" icon={AlertTriangle} tone="rose" />
        <StatCard label="Due Today" value={stats.dueToday} sub={fmtDate(today)} icon={Clock} tone="gold" />
        <StatCard label="Due This Week" value={stats.dueWeek} sub="Next 7 days" icon={ListTodo} tone="blush" />
        <StatCard label="Upcoming Events" value={stats.upcomingEvents} sub={`Task completion ${stats.completedPct}%`} icon={CalendarDays} tone="sage" />
      </div>

      <div className="grid xl:grid-cols-3 gap-5 mb-6 items-start">
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-playfair text-lg sm:text-xl font-semibold text-ink">{monthLabel}</h2>
            <div className="flex items-center gap-2">
              <button type="button" onClick={goToday} className="btn-secondary !px-3.5 !py-1.5 text-xs">Today</button>
              <IconButton title="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={16} /></IconButton>
              <IconButton title="Next month" onClick={() => moveMonth(1)}><ChevronRight size={16} /></IconButton>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-center text-[11px] sm:text-xs font-semibold text-stone-400 uppercase tracking-wide py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((date, idx) => {
              if (!date) return <div key={`blank-${idx}`} className="min-h-[3.4rem] sm:min-h-[4.6rem]" />;
              const day = isoOf(date);
              const evs = eventsByDay.get(day) || [];
              const ts = tasksByDay.get(day) || [];
              const isSelected = day === selectedDay;
              const isToday = day === today;
              const hasOverdue = ts.some((t) => t.status !== 'Completed' && day < today);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[3.4rem] sm:min-h-[4.6rem] rounded-xl border p-1 sm:p-1.5 text-left transition-colors ${
                    isSelected
                      ? 'border-primary-400 bg-champagne-50 ring-1 ring-primary-300'
                      : isToday
                        ? 'border-rosegold-300 bg-rosegold-50'
                        : 'border-champagne-100 bg-white hover:bg-beige/60'
                  }`}
                >
                  <span className={`text-xs sm:text-sm font-semibold ${isToday ? 'text-rosegold-600' : 'text-ink'}`}>{date.getDate()}</span>
                  <span className="block mt-1 space-y-0.5">
                    {evs.slice(0, 2).map((ev) => (
                      <span key={ev.id} className="block truncate text-[9px] sm:text-[10px] leading-tight font-medium bg-primary-500 text-white rounded px-1 py-0.5">{ev.name || ev.event_code}</span>
                    ))}
                    {ts.slice(0, evs.length ? 1 : 2).map((t) => (
                      <span key={t.id} className={`block truncate text-[9px] sm:text-[10px] leading-tight rounded px-1 py-0.5 ${t.status === 'Completed' ? 'bg-sage-100 text-sage-700 line-through' : hasOverdue ? 'bg-red-100 text-red-700' : 'bg-rosegold-100 text-rosegold-700'}`}>{t.title}</span>
                    ))}
                    {(evs.length + ts.length) > 3 && (
                      <span className="block text-[9px] text-stone-400 px-1">+{evs.length + ts.length - 3} more</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 mt-3 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary-500" /> Event day</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-rosegold-200" /> Task due</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-red-200" /> Overdue</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sage-200" /> Completed</span>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">Selected day</p>
              <h3 className="font-playfair text-lg font-semibold text-ink mt-1">{fmtDate(selectedDay)}</h3>
            </div>
            <button type="button" onClick={() => openCreate({ due_date: selectedDay })} className="btn-secondary !px-3.5 !py-1.5 text-xs">
              <Plus size={14} /> Add task
            </button>
          </div>

          <p className="text-xs font-semibold uppercase tracking-wide text-stone-400 mb-2">Events ({dayEvents.length})</p>
          {dayEvents.length ? (
            <ul className="space-y-2 mb-5">
              {dayEvents.map((ev) => (
                <li key={ev.id} className="rounded-xl border border-champagne-200 bg-champagne-50/60 px-3.5 py-2.5">
                  <Link to="/events" className="font-medium text-ink hover:text-rosegold-600 text-sm">{ev.name || ev.event_code}</Link>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {[ev.venue_name, `${toNum(ev.expected_guests) || ''}` && `${ev.expected_guests} guests`, ev.status].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-400 mb-5">No events on this day.</p>
          )}

          <p className="text-xs font-semibold uppercase tracking-wide text-stone-400 mb-2">Tasks due ({dayTasks.length})</p>
          {dayTasks.length ? (
            <ul className="space-y-2">
              {dayTasks.map((t) => (
                <li key={t.id} className="rounded-xl border border-champagne-200 px-3.5 py-2.5 flex items-start gap-2.5">
                  <button
                    type="button"
                    title="Advance status"
                    onClick={() => cycleStatus(t)}
                    className={`mt-0.5 shrink-0 ${t.status === 'Completed' ? 'text-sage-600' : 'text-stone-300 hover:text-primary-500'}`}
                  >
                    <CheckCircle2 size={18} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium truncate ${t.status === 'Completed' ? 'text-stone-400 line-through' : 'text-ink'}`}>{t.title}</p>
                    <p className="text-xs text-stone-500">
                      {[t.priority, staffName(t.staff_id), t.status].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Badge tone={toneFor('priority', t.priority)}>{t.priority}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-400">Nothing due on this day. Click “Add task” to schedule one.</p>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-champagne-200">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <h2 className="font-playfair text-lg font-semibold text-ink shrink-0">All Tasks</h2>
            <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search tasks, events, staff…" className="lg:ml-auto lg:max-w-xs w-full" />
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input-field lg:!w-44">
              <option value="All">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }} className="input-field lg:!w-40">
              <option value="All">All priorities</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={eventFilter} onChange={(e) => { setEventFilter(e.target.value); setPage(1); }} className="input-field lg:!w-52">
              <option value="All">All events</option>
              {events.filter((e) => !e.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
            </select>
          </div>
        </div>

        {pageRows.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-beige/70 border-b border-champagne-200">
                  <tr>
                    <Th>Task</Th>
                    <Th onSort={(k) => setSort(nextSort(sort, k))} sortKey="due_date" currentSort={sort}>Due Date</Th>
                    <Th>Event</Th>
                    <Th>Assigned To</Th>
                    <Th>Priority</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-champagne-100">
                  {pageRows.map((t) => {
                    const overdue = t.status !== 'Completed' && t.due_date && String(t.due_date).slice(0, 10) < today;
                    return (
                      <tr key={t.id} className="hover:bg-beige/50">
                        <td className="px-4 py-3">
                          <button type="button" onClick={() => cycleStatus(t)} title="Click to advance status" className={`mr-2 align-[-2px] ${t.status === 'Completed' ? 'text-sage-600' : 'text-stone-300 hover:text-primary-500'}`}>
                            <CheckCircle2 size={17} />
                          </button>
                          <span className={`font-medium ${t.status === 'Completed' ? 'text-stone-400 line-through' : 'text-ink'}`}>{t.title}</span>
                          {t.description && <span className="block text-xs text-stone-400 truncate max-w-[260px] mt-0.5">{t.description}</span>}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={overdue ? 'text-red-600 font-medium' : 'text-stone-600'}>{fmtDate(t.due_date)}</span>
                          {overdue && <span className="block text-[11px] text-red-500">Overdue</span>}
                        </td>
                        <td className="px-4 py-3 text-stone-600">{eventName(t.event_id) || '—'}</td>
                        <td className="px-4 py-3 text-stone-600">{staffName(t.staff_id) || '—'}</td>
                        <td className="px-4 py-3"><Badge tone={toneFor('priority', t.priority)}>{t.priority}</Badge></td>
                        <td className="px-4 py-3"><Badge tone={toneFor('task', t.status)}>{t.status}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <IconButton title="Edit task" onClick={() => openEdit(t)}><Pencil size={15} /></IconButton>
                            <IconButton title="Delete task" danger onClick={() => setConfirmDelete(t)}><Trash2 size={15} /></IconButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} totalPages={totalPages} onPage={setPage} />
          </>
        ) : (
          <EmptyState icon={ListTodo} title="No tasks found" message="Add your first task, or clear the filters to see everything." />
        )}
      </div>

      <Modal
        open={formOpen}
        title={editing ? 'Edit Task' : 'New Task'}
        subtitle={form.due_date ? `Due ${fmtDate(form.due_date)}` : ''}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary" disabled={saving} onClick={submit}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Task'}</button>
          </>
        }
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <Field label="Title *" className="sm:col-span-2">
            <input className="input-field" value={form.title} onChange={set('title')} placeholder="e.g. Confirm florist delivery" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <textarea className="input-field" rows={3} value={form.description} onChange={set('description')} placeholder="Details, checklist notes…" />
          </Field>
          <Field label="Due Date">
            <input type="date" className="input-field" value={form.due_date} onChange={set('due_date')} />
          </Field>
          <Field label="Priority">
            <select className="input-field" value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select className="input-field" value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Related Event">
            <select className="input-field" value={form.event_id} onChange={set('event_id')}>
              <option value="">No event</option>
              {events.filter((e) => !e.archived).map((ev) => <option key={ev.id} value={ev.id}>{ev.name || ev.event_code}</option>)}
            </select>
          </Field>
          <Field label="Assigned To (Staff)" className="sm:col-span-2">
            <select className="input-field" value={form.staff_id} onChange={set('staff_id')}>
              <option value="">Unassigned</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.name}</option>)}
            </select>
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Task"
        message={`Delete "${confirmDelete?.title || ''}"? This cannot be undone.`}
        confirmLabel="Delete Task"
        danger
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={doDelete}
      />
    </div>
  );
};

export default CalendarTasks;
