import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell, BellRing, CheckCheck, AlertTriangle, ClipboardCheck, CalendarDays,
  Wallet, Receipt, ListTodo, ArrowRight, Inbox,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCollections, readNotificationIds, markNotificationsRead } from '../../lib/store';
import { buildNotifications, fmtDate } from '../../lib/finance';
import {
  PageHeader, Badge, EmptyState, LoadingState, StatCard,
} from '../../components/admin/AdminUI';

const TYPE_META = {
  expense_approval: { icon: ClipboardCheck, label: 'Expense Approval' },
  upcoming_event: { icon: CalendarDays, label: 'Upcoming Event' },
  budget_overrun: { icon: AlertTriangle, label: 'Budget Exceeded' },
  client_balance: { icon: Wallet, label: 'Client Balance' },
  vendor_due: { icon: Receipt, label: 'Vendor Due' },
  task_due: { icon: ListTodo, label: 'Task Due' },
};

const SEVERITY_TONE = {
  danger: 'bg-red-100 text-red-700',
  warning: 'bg-champagne-100 text-champagne-700',
  info: 'bg-sage-100 text-sage-700',
};

const Notifications = () => {
  const { data, loading } = useCollections(['events', 'expenses', 'client_payments', 'tasks']);
  const [readIds, setReadIds] = useState(() => readNotificationIds());
  const [filter, setFilter] = useState('all');

  const notifications = useMemo(
    () => buildNotifications({
      events: data.events || [],
      expenses: data.expenses || [],
      clientPayments: data.client_payments || [],
      tasks: data.tasks || [],
    }),
    [data],
  );

  const withRead = notifications.map((n) => ({ ...n, read: readIds.has(n.id) }));
  const unread = withRead.filter((n) => !n.read);
  const danger = withRead.filter((n) => n.severity === 'danger').length;
  const warnings = withRead.filter((n) => n.severity === 'warning').length;

  const visible = withRead.filter((n) => {
    if (filter === 'unread') return !n.read;
    if (filter === 'attention') return n.severity === 'danger' || n.severity === 'warning';
    if (filter.startsWith('type:')) return n.type === filter.slice(5);
    return true;
  });

  const markOne = (id) => {
    markNotificationsRead([id]);
    setReadIds(readNotificationIds());
  };

  const markAll = () => {
    markNotificationsRead(withRead.map((n) => n.id));
    setReadIds(readNotificationIds());
    toast.success('All notifications marked as read');
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <LoadingState label="Loading notifications…" />
      </div>
    );
  }

  const filterBtn = (key, label, count) => (
    <button
      key={key}
      type="button"
      onClick={() => setFilter(key)}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${filter === key ? 'bg-primary-500 text-white border-primary-500' : 'border-champagne-300 bg-white text-ink hover:bg-beige'}`}
    >
      {label}
      <span className={`text-[11px] px-1.5 py-0.5 rounded-full ${filter === key ? 'bg-white/25 text-white' : 'bg-beige text-stone-500'}`}>{count}</span>
    </button>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Notifications"
        subtitle="Approvals, due payments, upcoming events and overdue tasks — generated live from your records."
        actions={(
          <button type="button" className="btn-secondary" onClick={markAll} disabled={!unread.length}>
            <CheckCheck size={16} /> Mark all read
          </button>
        )}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-5">
        <StatCard label="Total Notifications" value={withRead.length} sub="Derived from current records" icon={Bell} tone="gold" />
        <StatCard label="Unread" value={unread.length} sub="Not yet opened" icon={BellRing} tone="rose" />
        <StatCard label="Needs Attention" value={danger + warnings} sub={`${danger} urgent · ${warnings} warning`} icon={AlertTriangle} tone="blush" />
        <StatCard label="Read" value={withRead.length - unread.length} sub="Marked as read by you" icon={CheckCheck} tone="sage" />
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {filterBtn('all', 'All', withRead.length)}
        {filterBtn('unread', 'Unread', unread.length)}
        {filterBtn('attention', 'Needs Attention', danger + warnings)}
        {Object.entries(TYPE_META).map(([type, meta]) => filterBtn(`type:${type}`, meta.label, withRead.filter((n) => n.type === type).length))}
      </div>

      <div className="card overflow-hidden">
        {visible.length ? (
          <ul className="divide-y divide-champagne-100">
            {visible.map((n) => {
              const meta = TYPE_META[n.type] || { icon: Bell, label: 'Notification' };
              const Icon = meta.icon;
              return (
                <li key={n.id} className={`flex gap-3.5 px-4 sm:px-5 py-4 ${n.read ? 'bg-white' : 'bg-champagne-50/70'}`}>
                  <div className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center ${n.read ? 'bg-beige text-stone-400' : 'bg-rosegold-100 text-rosegold-600'}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm ${n.read ? 'text-stone-500 font-medium' : 'text-ink font-semibold'}`}>{n.title}</p>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-rosegold-500 shrink-0" aria-label="Unread" />}
                      <Badge tone={SEVERITY_TONE[n.severity] || SEVERITY_TONE.info}>{n.severity}</Badge>
                      <Badge tone="bg-beige text-stone-600">{meta.label}</Badge>
                    </div>
                    <p className="text-sm text-stone-500 mt-1 leading-relaxed">{n.message}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2">
                      {n.date && <span className="text-xs text-stone-400">{fmtDate(n.date)}</span>}
                      {n.link && (
                        <Link
                          to={n.link}
                          onClick={() => markOne(n.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rosegold-600 hover:underline"
                        >
                          View <ArrowRight size={12} />
                        </Link>
                      )}
                      {!n.read && (
                        <button type="button" onClick={() => markOne(n.id)} className="text-xs font-medium text-primary-700 hover:underline">
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={Inbox}
            title={filter === 'unread' ? 'All caught up' : 'No notifications here'}
            message={filter === 'unread' ? 'You have read everything. New alerts will appear here as records change.' : 'Nothing matches this filter right now. Pending approvals, balances and due tasks will show up automatically.'}
          />
        )}
      </div>

      <p className="text-xs text-stone-400 mt-4 leading-relaxed">
        Notifications are calculated from events, expenses, payments and tasks — they update whenever those records change.
        Read state is stored on this device.
      </p>
    </div>
  );
};

export default Notifications;
