import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign, Receipt, TrendingUp, Wallet, HandCoins, Landmark, CalendarDays,
  ClipboardCheck, AlertTriangle, Clock, CheckCircle2, ArrowRight, Percent,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  AreaChart, Area, PieChart, Pie, Cell,
} from 'recharts';
import { toast } from 'sonner';
import { useCollections, updateRecord } from '../../lib/store';
import { dashboardSummary, money, moneyShort, fmtDate, toneFor, eventFinancials } from '../../lib/finance';
import { usePermissions } from '../../lib/permissions';
import { PageHeader, StatCard, Badge, EmptyState, LoadingState } from '../../components/admin/AdminUI';

const CHART_COLORS = ['#B98F3E', '#B76E79', '#8FA382', '#DCC088', '#CE7E8C', '#71855F', '#CBA45F', '#A65A66'];
const tooltipStyle = {
  contentStyle: {
    background: '#FFFBF5',
    border: '1px solid #EAD9B0',
    borderRadius: 12,
    fontSize: 13,
    color: '#43352C',
  },
};

const Dashboard = () => {
  const { data, loading, refreshOne } = useCollections(['events', 'expenses', 'client_payments', 'tasks', 'inquiries']);
  const { can, role } = usePermissions();

  const events = data.events || [];
  const expenses = data.expenses || [];
  const payments = data.client_payments || [];
  const tasks = data.tasks || [];
  const inquiries = data.inquiries || [];

  const summary = useMemo(
    () => dashboardSummary({ events, expenses, clientPayments: payments, tasks }),
    [events, expenses, payments, tasks],
  );

  const recentTransactions = useMemo(() => {
    const tx = [
      ...payments.map((p) => ({
        id: `pay-${p.id}`,
        kind: 'Client payment',
        label: p.client_name || 'Client',
        amount: p.type === 'refund' ? -p.amount : p.amount,
        date: p.payment_date,
        ref: p.payment_code,
      })),
      ...expenses
        .filter((e) => e.approval_status === 'approved')
        .map((e) => ({
          id: `exp-${e.id}`,
          kind: 'Expense paid',
          label: e.description || e.category,
          amount: -e.amount_paid,
          date: e.payment_date || e.expense_date,
          ref: e.expense_code,
        }))
        .filter((t) => t.amount !== 0),
    ];
    return tx.sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 8);
  }, [payments, expenses]);

  const overBudgetEvents = useMemo(
    () => events
      .map((ev) => ({ event: ev, fin: eventFinancials(ev, expenses, payments) }))
      .filter((x) => x.fin.overBudget),
    [events, expenses, payments],
  );

  const approve = async (expense) => {
    try {
      await updateRecord('expenses', expense.id, {
        approval_status: 'approved',
        approved_by: role,
        approval_date: new Date().toISOString(),
        rejection_reason: '',
      });
      toast.success('Expense approved');
      refreshOne('expenses');
    } catch {
      toast.error('Could not approve this expense');
    }
  };

  if (loading) {
    return (
      <div className="p-6 sm:p-8">
        <LoadingState label="Crunching your numbers…" />
      </div>
    );
  }

  const eventStatusRows = Object.entries(summary.eventCounts).map(([status, count]) => ({
    status,
    count,
    pct: summary.totalEvents ? Math.round((count / summary.totalEvents) * 100) : 0,
  }));

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Dashboard Overview"
        subtitle="Live financial and event performance — every figure is calculated from your records."
        actions={
          <Link to="/reports" className="btn-secondary">
            View Financial Reports <ArrowRight size={16} />
          </Link>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-5">
        <StatCard label="Total Revenue" value={money(summary.totalRevenue)} sub="Net client payments received" icon={DollarSign} tone="gold" />
        <StatCard label="Total Expenses" value={money(summary.totalExpenses)} sub="Approved expenses only" icon={Receipt} tone="rose" />
        <StatCard label="Net Profit" value={money(summary.netProfit)} sub={`Margin ${summary.profitMargin}%`} icon={TrendingUp} tone="sage" />
        <StatCard label="Profit Margin" value={`${summary.profitMargin}%`} sub="Net profit ÷ revenue" icon={Percent} tone="blush" />
        <StatCard label="Pending Vendor Payments" value={money(summary.pendingVendorPayments)} sub={`of ${money(summary.vendorPaymentsTotal)} paid out`} icon={HandCoins} tone="rose" />
        <StatCard label="Outstanding Client Balances" value={money(summary.outstandingClient)} sub="Agreed price not yet received" icon={Wallet} tone="gold" />
        <StatCard label="Monthly Revenue" value={money(summary.monthlyRevenue)} sub="Current month received" icon={Landmark} tone="sage" />
        <StatCard label="Monthly Expenses" value={money(summary.monthlyExpenses)} sub={`Monthly profit ${money(summary.monthlyProfit)}`} icon={CalendarDays} tone="blush" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        {[
          ['Total Events', summary.totalEvents],
          ['Upcoming (7 days)', summary.upcomingEvents.length],
          ['Completed', summary.eventCounts['Completed'] || 0],
          ['Cancelled', summary.eventCounts['Cancelled'] || 0],
          ['In Progress', summary.eventCounts['In Progress'] || 0],
          ['New Inquiries', inquiries.filter((i) => i.status === 'new').length],
        ].map(([label, value]) => (
          <div key={label} className="card px-4 py-4 text-center">
            <p className="font-playfair text-2xl font-semibold text-ink">{value}</p>
            <p className="text-[11px] sm:text-xs text-stone-500 mt-0.5 uppercase tracking-wide">{label}</p>
          </div>
        ))}
      </div>

      {overBudgetEvents.length > 0 && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 flex gap-3">
          <AlertTriangle className="text-red-600 shrink-0 mt-0.5" size={20} />
          <div>
            <p className="font-semibold text-red-700 text-sm sm:text-base">Budget overrun alert</p>
            <p className="text-sm text-red-600">
              {overBudgetEvents.map((x) => `${x.event.name || x.event.event_code} (${x.fin.budgetUtilization}% of budget)`).join(' · ')}
            </p>
          </div>
        </div>
      )}

      <div className="grid xl:grid-cols-2 gap-5 mb-5">
        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-1">Revenue vs Expenses</h3>
          <p className="text-xs text-stone-500 mb-4">Last 6 months · client payments received vs approved expenses</p>
          {summary.series.some((s) => s.revenue || s.expenses) ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={summary.series} margin={{ top: 5, right: 5, left: -5, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAD9B0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#78716C' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={(v) => moneyShort(v)} />
                <Tooltip {...tooltipStyle} formatter={(v) => money(v)} />
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Bar dataKey="revenue" name="Revenue" fill="#B98F3E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#B76E79" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={TrendingUp} title="No financial activity yet" message="Record client payments and approved expenses and this chart will draw itself." />
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-1">Monthly Profit</h3>
          <p className="text-xs text-stone-500 mb-4">Revenue minus approved expenses, per month</p>
          {summary.series.some((s) => s.revenue || s.expenses) ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={summary.series} margin={{ top: 5, right: 5, left: -5, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAD9B0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#78716C' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={(v) => moneyShort(v)} />
                <Tooltip {...tooltipStyle} formatter={(v) => money(v)} />
                <Area type="monotone" dataKey="profit" name="Profit" stroke="#8FA382" fill="#8FA382" fillOpacity={0.25} strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={CheckCircle2} title="No profit data yet" message="Profit appears here once income and expenses are recorded." />
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mb-5">
        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-1">Expenses by Category</h3>
          <p className="text-xs text-stone-500 mb-3">Approved spending share</p>
          {summary.expensesByCategory.length ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={summary.expensesByCategory}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {summary.expensesByCategory.map((entry, i) => (
                      <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...tooltipStyle} formatter={(v) => money(v)} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="space-y-1.5 mt-2">
                {summary.expensesByCategory.slice(0, 5).map((c, i) => (
                  <li key={c.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-stone-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />{c.name}</span>
                    <span className="font-medium text-ink">{money(c.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState icon={Receipt} title="No approved expenses" message="Approved expenses will break down by category here." />
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-3">Event Status Overview</h3>
          {eventStatusRows.length ? (
            <ul className="space-y-3.5">
              {eventStatusRows.map((row) => (
                <li key={row.status}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <Badge tone={toneFor('event', row.status)}>{row.status}</Badge>
                    <span className="text-stone-500">{row.count} · {row.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-beige overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary-400 to-rosegold-400 transition-all" style={{ width: `${row.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarDays} title="No events yet" message="Create your first event to start tracking its status." />
          )}
          <Link to="/events" className="inline-flex items-center gap-1.5 mt-5 text-sm font-medium text-rosegold-600 hover:text-rosegold-700">
            Manage events <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-3">Upcoming Events</h3>
          {summary.upcomingEvents.length ? (
            <ul className="space-y-3">
              {summary.upcomingEvents.slice(0, 5).map((ev) => (
                <li key={ev.id} className="flex gap-3 rounded-xl border border-champagne-200 bg-champagne-50/60 px-3.5 py-3">
                  <div className="h-11 w-11 shrink-0 rounded-xl bg-rosegold-50 border border-rosegold-100 flex flex-col items-center justify-center text-rosegold-700">
                    <span className="text-[15px] font-bold leading-none">{new Date(`${String(ev.event_date).slice(0, 10)}T00:00:00`).getDate()}</span>
                    <span className="text-[9px] uppercase tracking-wide">{new Date(`${String(ev.event_date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'short' })}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-ink text-sm truncate">{ev.name || ev.event_code}</p>
                    <p className="text-xs text-stone-500 truncate">{fmtDate(ev.event_date)}{ev.venue_name ? ` · ${ev.venue_name}` : ''}</p>
                    <Badge tone={toneFor('event', ev.status)}>{ev.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarDays} title="Nothing this week" message="No confirmed events in the next 7 days." />
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-1">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-3">Recent Transactions</h3>
          {recentTransactions.length ? (
            <ul className="divide-y divide-champagne-200/70">
              {recentTransactions.map((t) => (
                <li key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{t.label}</p>
                    <p className="text-xs text-stone-500">{t.kind} · {fmtDate(t.date)}{t.ref ? ` · ${t.ref}` : ''}</p>
                  </div>
                  <span className={`text-sm font-semibold shrink-0 ${t.amount >= 0 ? 'text-sage-700' : 'text-rosegold-700'}`}>
                    {t.amount >= 0 ? '+' : '−'}{money(Math.abs(t.amount))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Wallet} title="No transactions yet" message="Payments and paid expenses will appear here." />
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-1">Pending Approvals</h3>
          <p className="text-xs text-stone-500 mb-3">Expenses waiting for an authorized admin</p>
          {summary.pendingApprovals.length ? (
            <ul className="space-y-2.5">
              {summary.pendingApprovals.slice(0, 5).map((e) => (
                <li key={e.id} className="rounded-xl border border-champagne-200 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink truncate">{e.description || e.category}</p>
                    <span className="text-sm font-semibold text-rosegold-700 shrink-0">{money(e.final_amount ?? e.amount)}</span>
                  </div>
                  <div className="flex items-center justify-between mt-1.5">
                    <p className="text-xs text-stone-500">{e.vendor_name || 'No vendor'} · {fmtDate(e.expense_date)}</p>
                    {can('approve_expenses') && (
                      <button type="button" onClick={() => approve(e)} className="inline-flex items-center gap-1 text-xs font-semibold text-sage-700 hover:text-sage-600">
                        <CheckCircle2 size={14} /> Approve
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardCheck} title="All caught up" message="No expenses are waiting for approval." />
          )}
          <Link to="/expenses" className="inline-flex items-center gap-1.5 mt-4 text-sm font-medium text-rosegold-600 hover:text-rosegold-700">
            Open expense sheet <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card p-5">
          <h3 className="font-playfair text-lg font-semibold text-ink mb-3">Tasks Needing Attention</h3>
          {summary.overdueTasks.length ? (
            <ul className="space-y-2.5">
              {summary.overdueTasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/60 px-3.5 py-3">
                  <Clock size={16} className="text-red-600 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{t.title}</p>
                    <p className="text-xs text-red-600">Overdue · due {fmtDate(t.due_date)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardCheck} title="No overdue tasks" message="Deadlines are under control." />
          )}
          <Link to="/calendar" className="inline-flex items-center gap-1.5 mt-4 text-sm font-medium text-rosegold-600 hover:text-rosegold-700">
            Open calendar & tasks <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
