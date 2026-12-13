/* Financial calculation engine — every figure in the admin panel is derived
   here from stored records. Nothing is hardcoded. */

export const toNum = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export const round2 = (n) => Math.round((toNum(n) + Number.EPSILON) * 100) / 100;

/** Central currency configuration — PKR is the platform default everywhere.
    All monetary values are stored as plain numbers; formatting happens here. */
export const CURRENCY = {
  code: 'PKR',
  name: 'Pakistani Rupee',
  symbol: 'Rs.',
  locale: 'en-PK',
};

export function money(n) {
  const value = toNum(n);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(Math.abs(value)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value < 0 ? '-' : ''}${CURRENCY.symbol} ${formatted}`;
}

/** Compact PKR for chart axes: Rs. 850, Rs. 4.5L, Rs. 1.2Cr. */
export function moneyShort(n) {
  const value = toNum(n);
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}Rs. ${parseFloat((abs / 10000000).toFixed(1))}Cr`;
  if (abs >= 100000) return `${sign}Rs. ${parseFloat((abs / 100000).toFixed(1))}L`;
  if (abs >= 1000) return `${sign}Rs. ${parseFloat((abs / 1000).toFixed(1))}k`;
  return `${sign}Rs. ${abs}`;
}

export function fmtDate(d) {
  if (!d) return '—';
  const date = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(d).slice(0, 10);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function inRange(dateStr, start, end) {
  if (!dateStr) return false;
  const d = String(dateStr).slice(0, 10);
  if (start && d < start) return false;
  if (end && d > end) return false;
  return true;
}

/** Expense maths: Total = qty × unit price; Final = Total − Discount + Tax;
    Remaining = Final − Paid. Payment status is derived, never hand-typed. */
export function expenseCalc(row = {}) {
  const total = round2(toNum(row.quantity ?? 1) * toNum(row.unit_price));
  const final = round2(total - toNum(row.discount) + toNum(row.tax));
  const paid = round2(toNum(row.amount_paid));
  const remaining = round2(final - paid);
  const status = final > 0 && paid >= final ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
  return {
    total_amount: total,
    final_amount: final,
    remaining_amount: remaining,
    payment_status: status,
  };
}

export function normalizeExpense(row = {}) {
  const calc = expenseCalc(row);
  return {
    ...row,
    quantity: toNum(row.quantity ?? 1),
    unit_price: toNum(row.unit_price),
    discount: toNum(row.discount),
    tax: toNum(row.tax),
    amount_paid: toNum(row.amount_paid),
    ...calc,
    amount: calc.final_amount,
  };
}

export const isApprovedExpense = (e) => (e.approval_status || 'approved') === 'approved';
export const isPendingExpense = (e) => e.approval_status === 'pending';
export const isRejectedExpense = (e) => e.approval_status === 'rejected';

export function approvedExpenses(expenses = []) {
  return expenses.filter(isApprovedExpense);
}

export function validClientPayments(payments = []) {
  return payments.filter((p) => p.status === 'completed' && p.type !== 'refund');
}

export function clientReceived(eventId, payments = []) {
  const list = payments.filter((p) => p.event_id === eventId && p.status === 'completed');
  const received = list.filter((p) => p.type !== 'refund').reduce((s, p) => s + toNum(p.amount), 0);
  const refunds = list.filter((p) => p.type === 'refund').reduce((s, p) => s + toNum(p.amount), 0);
  return { received: round2(received), refunds: round2(refunds), net: round2(received - refunds) };
}

/** Full financial picture FOR ONE event. Revenue = net valid client payments
    received. Expenses = approved expenses only (rejected never count). */
export function eventFinancials(event, expenses = [], payments = []) {
  const evExpenses = expenses.filter((e) => e.event_id === event?.id);
  const approved = evExpenses.filter(isApprovedExpense);
  const totalExpenses = round2(approved.reduce((s, e) => s + toNum(e.final_amount ?? e.amount), 0));
  const paidToVendors = round2(approved.reduce((s, e) => s + toNum(e.amount_paid), 0));
  const outstandingVendors = round2(totalExpenses - paidToVendors);
  const { refunds, net } = clientReceived(event?.id, payments);
  const agreed = toNum(event?.agreed_price);
  const budget = toNum(event?.budget ?? event?.total_budget);
  const netProfit = round2(net - totalExpenses);
  return {
    budget,
    agreedPrice: agreed,
    revenueReceived: net,
    refunds,
    totalExpenses,
    paidToVendors,
    outstandingVendors,
    outstandingClient: round2(Math.max(agreed - net, 0)),
    netProfit,
    profitMargin: net > 0 ? round2((netProfit / net) * 100) : 0,
    budgetUtilization: budget > 0 ? round2((totalExpenses / budget) * 100) : 0,
    overBudget: budget > 0 && totalExpenses > budget,
    pendingExpenses: evExpenses.filter(isPendingExpense).length,
    expenses: evExpenses,
    approvedExpenses: approved,
  };
}

export function monthKey(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function lastMonthsSeries(expenses = [], payments = [], months = 6) {
  const now = new Date();
  const buckets = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const base = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`;
    const label = base.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    buckets.push({ key, label, revenue: 0, expenses: 0, profit: 0 });
  }
  const keyOf = (d) => String(d || '').slice(0, 7);
  for (const p of validClientPayments(payments)) {
    const b = buckets.find((x) => x.key === keyOf(p.payment_date));
    if (b) b.revenue = round2(b.revenue + toNum(p.amount));
  }
  for (const p of payments.filter((x) => x.type === 'refund' && x.status === 'completed')) {
    const b = buckets.find((x) => x.key === keyOf(p.payment_date));
    if (b) b.revenue = round2(b.revenue - toNum(p.amount));
  }
  for (const e of approvedExpenses(expenses)) {
    const b = buckets.find((x) => x.key === keyOf(e.expense_date));
    if (b) b.expenses = round2(b.expenses + toNum(e.final_amount ?? e.amount));
  }
  buckets.forEach((b) => {
    b.profit = round2(b.revenue - b.expenses);
  });
  return buckets;
}

export function expensesByCategory(expenses = []) {
  const map = new Map();
  for (const e of approvedExpenses(expenses)) {
    const name = e.category || 'Miscellaneous';
    map.set(name, round2((map.get(name) || 0) + toNum(e.final_amount ?? e.amount)));
  }
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function dashboardSummary({ events = [], expenses = [], clientPayments = [], tasks = [] } = {}) {
  const approved = approvedExpenses(expenses);
  const totalExpenses = round2(approved.reduce((s, e) => s + toNum(e.final_amount ?? e.amount), 0));
  const paidToVendors = round2(approved.reduce((s, e) => s + toNum(e.amount_paid), 0));
  const valid = validClientPayments(clientPayments);
  const refunds = round2(
    clientPayments.filter((p) => p.type === 'refund' && p.status === 'completed').reduce((s, p) => s + toNum(p.amount), 0),
  );
  const totalRevenue = round2(valid.reduce((s, p) => s + toNum(p.amount), 0) - refunds);
  const netProfit = round2(totalRevenue - totalExpenses);

  const outstandingClient = round2(
    events.reduce((s, ev) => s + Math.max(toNum(ev.agreed_price) - clientReceived(ev.id, clientPayments).net, 0), 0),
  );

  const statusOf = (ev) => ev.status || 'Inquiry';
  const counts = {};
  events.forEach((ev) => {
    counts[statusOf(ev)] = (counts[statusOf(ev)] || 0) + 1;
  });

  const today = todayISO();
  const inAWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const upcoming = events
    .filter((ev) => ev.event_date && String(ev.event_date).slice(0, 10) >= today && String(ev.event_date).slice(0, 10) <= inAWeek && ev.status !== 'Cancelled' && ev.status !== 'Completed')
    .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)));

  const series = lastMonthsSeries(expenses, clientPayments, 6);
  const currentMonth = series[series.length - 1];
  const pendingApprovals = expenses.filter(isPendingExpense);
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.due_date && String(t.due_date).slice(0, 10) < today,
  );

  return {
    totalRevenue,
    totalExpenses,
    netProfit,
    profitMargin: totalRevenue > 0 ? round2((netProfit / totalRevenue) * 100) : 0,
    pendingVendorPayments: round2(totalExpenses - paidToVendors),
    vendorPaymentsTotal: paidToVendors,
    outstandingClient,
    monthlyRevenue: currentMonth?.revenue || 0,
    monthlyExpenses: currentMonth?.expenses || 0,
    monthlyProfit: currentMonth?.profit || 0,
    eventCounts: counts,
    totalEvents: events.filter((e) => !e.archived).length,
    upcomingEvents: upcoming,
    series,
    pendingApprovals,
    overdueTasks,
    expensesByCategory: expensesByCategory(expenses),
  };
}

export function clientSummary(client, events = [], payments = []) {
  const clientEvents = events.filter(
    (e) => e.client_id === client?.id || (client && e.client_name && e.client_name === client.full_name),
  );
  const clientPayments = payments.filter(
    (p) => p.client_id === client?.id || clientEvents.some((e) => e.id === p.event_id),
  );
  const received = round2(
    clientPayments
      .filter((p) => p.status === 'completed' && p.type !== 'refund')
      .reduce((s, p) => s + toNum(p.amount), 0),
  );
  const agreed = round2(clientEvents.reduce((s, e) => s + toNum(e.agreed_price), 0));
  return {
    events: clientEvents,
    payments: clientPayments,
    totalEvents: clientEvents.length,
    totalRevenue: received,
    agreedTotal: agreed,
    outstanding: round2(Math.max(agreed - received, 0)),
  };
}

export function vendorSummary(vendor, expenses = []) {
  const vendorExpenses = expenses.filter(
    (e) =>
      e.vendor_id === vendor?.id ||
      (vendor && e.vendor_name && e.vendor_name.toLowerCase() === (vendor.vendor_name || vendor.company_name || '').toLowerCase()),
  );
  const approved = vendorExpenses.filter(isApprovedExpense);
  const total = round2(approved.reduce((s, e) => s + toNum(e.final_amount ?? e.amount), 0));
  const paid = round2(approved.reduce((s, e) => s + toNum(e.amount_paid), 0));
  return {
    expenses: vendorExpenses,
    approvedExpenses: approved,
    totalPayments: paid,
    totalBilled: total,
    outstanding: round2(total - paid),
  };
}

/** Derived notification feed (§13). Read/unread state is kept by the caller. */
export function buildNotifications({ events = [], expenses = [], clientPayments = [], tasks = [] } = {}) {
  const list = [];
  const push = (type, title, message, link, severity = 'info', date = null, refId = '') =>
    list.push({ id: `${type}-${refId || title}`, type, title, message, link, severity, date });

  const today = todayISO();
  const inAWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  for (const e of expenses.filter(isPendingExpense)) {
    push(
      'expense_approval',
      'Expense pending approval',
      `${e.expense_code || e.expense_id || 'Expense'} · ${e.category || 'Expense'} · ${money(e.final_amount ?? e.amount)} awaiting approval`,
      '/expenses',
      'warning',
      e.expense_date,
      e.id,
    );
  }

  for (const ev of events) {
    const d = ev.event_date ? String(ev.event_date).slice(0, 10) : null;
    if (d && d >= today && d <= inAWeek && ev.status !== 'Completed' && ev.status !== 'Cancelled') {
      push('upcoming_event', 'Upcoming event', `${ev.name || ev.event_code} is on ${fmtDate(d)}${ev.venue_name ? ` at ${ev.venue_name}` : ''}`, '/events', 'info', d, ev.id);
    }
    const fin = eventFinancials(ev, expenses, clientPayments);
    if (fin.overBudget) {
      push('budget_overrun', 'Budget exceeded', `${ev.name || ev.event_code} is at ${fin.budgetUtilization}% of its ${money(fin.budget)} budget`, '/events', 'danger', d, ev.id);
    }
    if (fin.outstandingClient > 0 && ['Confirmed', 'In Progress', 'Completed'].includes(ev.status)) {
      push('client_balance', 'Outstanding client balance', `${ev.name || ev.event_code} still owes ${money(fin.outstandingClient)}`, '/payments', 'warning', d, ev.id);
    }
  }

  for (const e of approvedExpenses(expenses)) {
    const remaining = toNum(e.final_amount ?? e.amount) - toNum(e.amount_paid);
    if (remaining > 0 && e.expense_date && String(e.expense_date).slice(0, 10) < today) {
      push('vendor_due', 'Unpaid vendor amount', `${e.vendor_name || 'Vendor'} is owed ${money(remaining)} for ${e.category || 'expense'}`, '/expenses', 'warning', e.expense_date, e.id);
    }
  }

  for (const t of tasks) {
    const d = t.due_date ? String(t.due_date).slice(0, 10) : null;
    if (t.status !== 'Completed' && d && d <= inAWeek) {
      push('task_due', d < today ? 'Overdue task' : 'Task due soon', `${t.title} (${t.priority}) due ${fmtDate(d)}`, '/calendar', d < today ? 'danger' : 'info', d, t.id);
    }
  }

  return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function pctOf(value, total) {
  const t = toNum(total);
  if (!t) return 0;
  return round2((toNum(value) / t) * 100);
}

/** Tailwind badge classes per semantic status (kept here so every admin
    module tones statuses identically). */
export function toneFor(kind, value) {
  const v = String(value || '').toLowerCase();
  if (kind === 'approval') {
    if (v === 'approved') return 'bg-sage-100 text-sage-700';
    if (v === 'rejected') return 'bg-red-100 text-red-700';
    return 'bg-rosegold-100 text-rosegold-700';
  }
  if (kind === 'paymentStatus') {
    if (v === 'paid') return 'bg-sage-100 text-sage-700';
    if (v === 'partial') return 'bg-champagne-100 text-champagne-700';
    if (v === 'unpaid') return 'bg-red-100 text-red-700';
    return 'bg-beige text-stone-700';
  }
  if (kind === 'event') {
    if (v === 'completed') return 'bg-sage-100 text-sage-700';
    if (v === 'confirmed') return 'bg-sage-100 text-sage-700';
    if (v === 'in progress') return 'bg-champagne-100 text-champagne-700';
    if (v === 'cancelled') return 'bg-red-100 text-red-700';
    if (v === 'quotation sent') return 'bg-rosegold-100 text-rosegold-700';
    return 'bg-beige text-stone-700';
  }
  if (kind === 'priority') {
    if (v === 'urgent') return 'bg-red-100 text-red-700';
    if (v === 'high') return 'bg-rosegold-100 text-rosegold-700';
    if (v === 'medium') return 'bg-champagne-100 text-champagne-700';
    return 'bg-sage-100 text-sage-700';
  }
  if (kind === 'task') {
    if (v === 'completed') return 'bg-sage-100 text-sage-700';
    if (v === 'in progress') return 'bg-champagne-100 text-champagne-700';
    return 'bg-beige text-stone-700';
  }
  return 'bg-beige text-stone-700';
}
