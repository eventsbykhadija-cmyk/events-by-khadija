import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Line,
} from 'recharts';
import { BarChart3, DollarSign, Receipt, TrendingUp, Wallet, Clock3, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { useCollections } from '../../lib/store';
import {
  money, moneyShort, fmtDate, toNum, round2, inRange, eventFinancials,
  isApprovedExpense, validClientPayments, pctOf,
} from '../../lib/finance';
import { downloadCSV, downloadExcel, downloadPDFTable, printTable } from '../../lib/exporters';
import {
  PageHeader, StatCard, Badge, Field, EmptyState, LoadingState, ExportButtons,
} from '../../components/admin/AdminUI';

const REPORTS = [
  { key: 'events', label: 'Event Profitability' },
  { key: 'categories', label: 'Expenses by Category' },
  { key: 'vendors', label: 'Vendor Payments' },
  { key: 'clients', label: 'Client Balances' },
  { key: 'payments', label: 'Client Payments' },
  { key: 'expenses', label: 'Expense Ledger' },
];

const tooltipStyle = {
  contentStyle: {
    background: '#FFFBF5', border: '1px solid #EAD9B0', borderRadius: 12, fontSize: 13, color: '#43352C',
  },
};

const Reports = () => {
  const { data, loading } = useCollections(['events', 'expenses', 'client_payments', 'vendors', 'clients', 'staff']);
  const events = data.events || [];
  const expenses = data.expenses || [];
  const payments = data.client_payments || [];
  const vendors = data.vendors || [];
  const clients = data.clients || [];

  const [report, setReport] = useState('events');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');

  const inWindow = (dateStr) => (!start && !end) || inRange(dateStr, start || null, end || null);

  const eventName = (id) => events.find((e) => e.id === id)?.name || eCode(id);
  const eCode = (id) => events.find((e) => e.id === id)?.event_code || '—';

  const filteredPayments = useMemo(
    () => payments.filter((p) => inWindow(p.payment_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payments, start, end],
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => inWindow(e.expense_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, start, end],
  );

  const pnl = useMemo(() => {
    const revenue = round2(
      validClientPayments(filteredPayments).reduce((s, p) => s + toNum(p.amount), 0)
      - filteredPayments.filter((p) => p.type === 'refund' && p.status === 'completed').reduce((s, p) => s + toNum(p.amount), 0),
    );
    const approved = filteredExpenses.filter(isApprovedExpense);
    const expenseTotal = round2(approved.reduce((s, e) => s + toNum(e.final_amount ?? e.amount), 0));
    const paidOut = round2(approved.reduce((s, e) => s + toNum(e.amount_paid), 0));
    const pending = payments.filter((p) => p.status === 'pending').reduce((s, p) => s + toNum(p.amount), 0);
    const refunds = round2(filteredPayments.filter((p) => p.type === 'refund' && p.status === 'completed').reduce((s, p) => s + toNum(p.amount), 0));
    return {
      revenue,
      refunds,
      expenseTotal,
      paidOut,
      outstandingVendors: round2(expenseTotal - paidOut),
      pending,
      profit: round2(revenue - expenseTotal),
    };
  }, [filteredPayments, filteredExpenses, payments]);

  const monthly = useMemo(() => {
    const map = new Map();
    const ensure = (key) => {
      if (!map.has(key)) map.set(key, { month: key, revenue: 0, expenses: 0, profit: 0 });
      return map.get(key);
    };
    for (const p of validClientPayments(filteredPayments)) {
      const b = ensure(String(p.payment_date || '').slice(0, 7));
      b.revenue = round2(b.revenue + toNum(p.amount));
    }
    for (const p of filteredPayments.filter((x) => x.type === 'refund' && x.status === 'completed')) {
      const b = ensure(String(p.payment_date || '').slice(0, 7));
      b.revenue = round2(b.revenue - toNum(p.amount));
    }
    for (const e of filteredExpenses.filter(isApprovedExpense)) {
      const b = ensure(String(e.expense_date || '').slice(0, 7));
      b.expenses = round2(b.expenses + toNum(e.final_amount ?? e.amount));
    }
    return [...map.values()]
      .filter((b) => b.month.length === 7)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((b) => ({
        ...b,
        label: new Date(`${b.month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        profit: round2(b.revenue - b.expenses),
      }));
  }, [filteredPayments, filteredExpenses]);

  const reportData = useMemo(() => {
    if (report === 'events') {
      const rows = events
        .filter((ev) => !ev.archived && (!start && !end ? true : inWindow(ev.event_date) || filteredPayments.some((p) => p.event_id === ev.id) || filteredExpenses.some((e) => e.event_id === ev.id)))
        .map((ev) => {
          const fin = eventFinancials(ev, expenses, payments);
          return {
            event: ev.name || ev.event_code,
            code: ev.event_code || '',
            date: fmtDate(ev.event_date),
            client: ev.client_name || '',
            _id: ev.id,
            budget: fin.budget,
            agreed: fin.agreedPrice,
            received: fin.revenueReceived,
            expenses: fin.totalExpenses,
            profit: fin.netProfit,
            margin: fin.profitMargin,
            outstandingClient: fin.outstandingClient,
            outstandingVendor: fin.outstandingVendors,
            _status: ev.status || '',
          };
        })
        .sort((a, b) => b.profit - a.profit);
      return {
        title: 'Event Profitability Report',
        columns: [
          { key: 'code', label: 'Event Code' },
          { key: 'event', label: 'Event' },
          { key: 'date', label: 'Date' },
          { key: 'client', label: 'Client' },
          { key: '_status', label: 'Status' },
          { key: (r) => money(r.budget), label: 'Budget' },
          { key: (r) => money(r.agreed), label: 'Agreed Price' },
          { key: (r) => money(r.received), label: 'Received' },
          { key: (r) => money(r.expenses), label: 'Expenses (approved)' },
          { key: (r) => money(r.profit), label: 'Net Profit' },
          { key: (r) => `${r.margin}%`, label: 'Margin' },
          { key: (r) => money(r.outstandingClient), label: 'Client Outstanding' },
          { key: (r) => money(r.outstandingVendor), label: 'Vendor Outstanding' },
        ],
        rows,
      };
    }
    if (report === 'categories') {
      const map = new Map();
      for (const e of filteredExpenses.filter(isApprovedExpense)) {
        const name = e.category || 'Miscellaneous';
        const cur = map.get(name) || { category: name, count: 0, total: 0, paid: 0 };
        cur.count += 1;
        cur.total = round2(cur.total + toNum(e.final_amount ?? e.amount));
        cur.paid = round2(cur.paid + toNum(e.amount_paid));
        map.set(name, cur);
      }
      const totalAll = [...map.values()].reduce((s, r) => s + r.total, 0);
      const rows = [...map.values()]
        .map((r) => ({ ...r, remaining: round2(r.total - r.paid), share: pctOf(r.total, totalAll) }))
        .sort((a, b) => b.total - a.total);
      return {
        title: 'Expenses by Category',
        columns: [
          { key: 'category', label: 'Category' },
          { key: 'count', label: 'Entries' },
          { key: (r) => money(r.total), label: 'Total (approved)' },
          { key: (r) => money(r.paid), label: 'Paid' },
          { key: (r) => money(r.remaining), label: 'Remaining' },
          { key: (r) => `${r.share}%`, label: 'Share' },
        ],
        rows,
      };
    }
    if (report === 'vendors') {
      const approved = filteredExpenses.filter(isApprovedExpense);
      const rows = vendors
        .map((v) => {
          const vName = v.vendor_name || v.company_name || '';
          const list = approved.filter((e) => e.vendor_id === v.id || (vName && (e.vendor_name || '').toLowerCase() === vName.toLowerCase()));
          const total = round2(list.reduce((s, e) => s + toNum(e.final_amount ?? e.amount), 0));
          const paid = round2(list.reduce((s, e) => s + toNum(e.amount_paid), 0));
          return {
            vendor: vName, category: v.category || v.service_type || '', phone: v.phone || '', email: v.email || '',
            entries: list.length, billed: total, paid, outstanding: round2(total - paid), _id: v.id,
          };
        })
        .filter((r) => r.entries > 0 || r.billed > 0)
        .sort((a, b) => b.outstanding - a.outstanding);
      return {
        title: 'Vendor Payments Report',
        columns: [
          { key: 'vendor', label: 'Vendor' },
          { key: 'category', label: 'Category' },
          { key: 'phone', label: 'Phone' },
          { key: 'email', label: 'Email' },
          { key: 'entries', label: 'Expense Entries' },
          { key: (r) => money(r.billed), label: 'Billed (approved)' },
          { key: (r) => money(r.paid), label: 'Paid' },
          { key: (r) => money(r.outstanding), label: 'Outstanding' },
        ],
        rows,
      };
    }
    if (report === 'clients') {
      const rows = clients
        .map((c) => {
          const cEvents = events.filter((e) => e.client_id === c.id || (c.full_name && e.client_name === c.full_name));
          const cPayments = payments.filter((p) => p.client_id === c.id || cEvents.some((e) => e.id === p.event_id));
          const received = round2(cPayments.filter((p) => p.status === 'completed' && p.type !== 'refund').reduce((s, p) => s + toNum(p.amount), 0));
          const agreed = round2(cEvents.reduce((s, e) => s + toNum(e.agreed_price), 0));
          return {
            client: c.full_name || c.name || '', phone: c.phone || '', email: c.email || '',
            eventCount: cEvents.length, agreed, received, outstanding: Math.max(agreed - received, 0),
          };
        })
        .sort((a, b) => b.outstanding - a.outstanding);
      return {
        title: 'Client Balances Report',
        columns: [
          { key: 'client', label: 'Client' },
          { key: 'phone', label: 'Phone' },
          { key: 'email', label: 'Email' },
          { key: 'eventCount', label: 'Events' },
          { key: (r) => money(r.agreed), label: 'Agreed Total' },
          { key: (r) => money(r.received), label: 'Received' },
          { key: (r) => money(r.outstanding), label: 'Outstanding' },
        ],
        rows,
      };
    }
    if (report === 'payments') {
      const rows = [...filteredPayments]
        .sort((a, b) => String(b.payment_date || '').localeCompare(String(a.payment_date || '')))
        .map((p) => ({
          code: p.payment_code || '', date: fmtDate(p.payment_date), client: p.client_name || '',
          event: eventName(p.event_id), type: p.type || '', method: p.method || '',
          amount: p.type === 'refund' ? -toNum(p.amount) : toNum(p.amount),
          status: p.status || '', reference: p.reference || '', _id: p.id,
        }));
      return {
        title: 'Client Payments Report',
        columns: [
          { key: 'code', label: 'Receipt No.' },
          { key: 'date', label: 'Date' },
          { key: 'client', label: 'Client' },
          { key: 'event', label: 'Event' },
          { key: 'type', label: 'Type' },
          { key: 'method', label: 'Method' },
          { key: (r) => money(r.amount), label: 'Amount' },
          { key: 'status', label: 'Status' },
          { key: 'reference', label: 'Reference' },
        ],
        rows,
      };
    }
    const rows = [...filteredExpenses]
      .sort((a, b) => String(b.expense_date || '').localeCompare(String(a.expense_date || '')))
      .map((e) => ({
        code: e.expense_code || '', date: fmtDate(e.expense_date), event: eventName(e.event_id),
        category: e.category || '', description: e.description || '', vendor: e.vendor_name || '',
        qty: toNum(e.quantity ?? 1), unitPrice: toNum(e.unit_price),
        total: toNum(e.total_amount), final: toNum(e.final_amount ?? e.amount),
        paid: toNum(e.amount_paid), remaining: round2(toNum(e.final_amount ?? e.amount) - toNum(e.amount_paid)),
        approval: e.approval_status || 'approved', paymentStatus: e.payment_status || '', _id: e.id,
      }));
    return {
      title: 'Expense Ledger',
      columns: [
        { key: 'code', label: 'Expense Code' },
        { key: 'date', label: 'Date' },
        { key: 'event', label: 'Event' },
        { key: 'category', label: 'Category' },
        { key: 'description', label: 'Description' },
        { key: 'vendor', label: 'Vendor' },
        { key: 'qty', label: 'Qty' },
        { key: (r) => money(r.unitPrice), label: 'Unit Price' },
        { key: (r) => money(r.final), label: 'Final Amount' },
        { key: (r) => money(r.paid), label: 'Paid' },
        { key: (r) => money(r.remaining), label: 'Remaining' },
        { key: 'approval', label: 'Approval' },
        { key: 'paymentStatus', label: 'Payment Status' },
      ],
      rows,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, events, expenses, payments, vendors, clients, filteredPayments, filteredExpenses, start, end]);

  const rangeLabel = start || end
    ? `${start ? fmtDate(start) : '…'} → ${end ? fmtDate(end) : '…'}`
    : 'All time';

  const runExport = async (kind) => {
    const { title, columns, rows } = reportData;
    if (!rows.length) return toast.info('Nothing to export for this report yet');
    try {
      if (kind === 'csv') { downloadCSV(title.replace(/\s+/g, '_').toLowerCase(), columns, rows); toast.success(`Exported ${rows.length} rows to CSV`); }
      if (kind === 'excel') { await downloadExcel(title.replace(/\s+/g, '_').toLowerCase(), columns, rows, 'Report'); toast.success(`Exported ${rows.length} rows to Excel`); }
      if (kind === 'pdf') { downloadPDFTable(title, columns, rows, rangeLabel); toast.success('PDF report downloaded'); }
      if (kind === 'print') printTable(title, columns, rows);
    } catch {
      toast.error('Export failed — please try again');
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <LoadingState label="Building your reports…" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Financial Reports"
        subtitle={`Profit, losses and balances — ${rangeLabel}. Figures are calculated live from your records.`}
        actions={(
          <ExportButtons
            onCsv={() => runExport('csv')}
            onExcel={() => runExport('excel')}
            onPdf={() => runExport('pdf')}
            onPrint={() => runExport('print')}
          />
        )}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-5">
        <StatCard label="Revenue (net)" value={money(pnl.revenue)} sub="Completed client payments minus refunds" icon={DollarSign} tone="gold" />
        <StatCard label="Approved Expenses" value={money(pnl.expenseTotal)} sub={`${pnl.paidOut ? money(pnl.paidOut) : '$0'} already paid out`} icon={Receipt} tone="rose" />
        <StatCard label="Net Profit / Loss" value={money(pnl.profit)} sub={pnl.revenue > 0 ? `Margin ${pctOf(pnl.profit, pnl.revenue)}%` : 'No revenue in period'} icon={TrendingUp} tone="sage" />
        <StatCard label="Outstanding" value={money(pnl.outstandingVendors)} sub={`To vendors · ${money(pnl.pending)} client payments pending`} icon={Clock3} tone="blush" />
      </div>

      <div className="card p-4 sm:p-5 mb-5">
        <div className="grid md:grid-cols-3 gap-4 items-end">
          <Field label="Report">
            <select className="input-field" value={report} onChange={(e) => setReport(e.target.value)}>
              {REPORTS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
          </Field>
          <Field label="From" hint="Leave blank for all-time">
            <input type="date" className="input-field" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="To">
            <input type="date" className="input-field" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {(start || end) && (
          <div className="flex flex-wrap items-center gap-3 mt-3">
            <Badge tone="bg-rosegold-100 text-rosegold-700">{rangeLabel}</Badge>
            <button type="button" className="text-sm text-rosegold-600 hover:underline font-medium" onClick={() => { setStart(''); setEnd(''); }}>
              Clear dates
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs text-stone-500"><Undo2 size={13} /> Refunds in period: {money(pnl.refunds)}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-stone-500"><Wallet size={13} /> Paid to vendors: {money(pnl.paidOut)}</span>
          </div>
        )}
      </div>

      <div className="card p-4 sm:p-5 mb-5">
        <h2 className="font-playfair text-lg font-semibold text-ink mb-1">Monthly Trend</h2>
        <p className="text-sm text-stone-500 mb-4">Revenue vs approved expenses per month in the selected period.</p>
        {monthly.length ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAD9B0" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#EAD9B0' }} tick={{ fill: '#78716C', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => moneyShort(v)} tick={{ fill: '#78716C', fontSize: 12 }} width={62} />
                <Tooltip {...tooltipStyle} formatter={(v) => money(v)} />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#B98F3E" radius={[6, 6, 0, 0]} maxBarSize={34} />
                <Bar dataKey="expenses" name="Expenses" fill="#B76E79" radius={[6, 6, 0, 0]} maxBarSize={34} />
                <Line type="monotone" dataKey="profit" name="Profit" stroke="#8FA382" strokeWidth={2} dot={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-stone-400 py-8 text-center">No payments or expenses in this period yet.</p>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-champagne-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-playfair text-lg font-semibold text-ink">{reportData.title}</h2>
            <p className="text-sm text-stone-500">{reportData.rows.length} row{reportData.rows.length === 1 ? '' : 's'} · {rangeLabel}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {REPORTS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setReport(r.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${report === r.key ? 'bg-primary-500 text-white border-primary-500' : 'border-champagne-300 text-ink bg-white hover:bg-beige'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {reportData.rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-beige/70 border-b border-champagne-200">
                <tr>
                  {reportData.columns.map((c) => (
                    <th key={c.label} className="px-4 py-3 text-left text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide whitespace-nowrap">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {reportData.rows.map((row, i) => (
                  <tr key={row._id || i} className="hover:bg-beige/50">
                    {reportData.columns.map((c, j) => {
                      const value = typeof c.key === 'function' ? c.key(row) : row[c.key];
                      return (
                        <td key={j} className={`px-4 py-3 whitespace-nowrap ${j === 0 || c.label === 'Event' ? 'text-ink font-medium' : 'text-stone-600'}`}>
                          {report === 'events' && c.label === 'Event' && row._id ? (
                            <Link to="/events" className="hover:text-rosegold-600">{value}</Link>
                          ) : value}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={BarChart3} title="No data for this report" message="Try a different date range, or record payments and expenses first." />
        )}
      </div>
    </div>
  );
};

export default Reports;
