import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { money, fmtDate } from './finance';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCSV(filename, columns, rows) {
  const header = columns.map((c) => String(typeof c.label === 'function' ? '' : c.label)).join(',');
  const lines = [header];
  for (const row of rows) {
    lines.push(columns.map((c) => {
      const v = typeof c.key === 'function' ? c.key(row) : row[c.key];
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(','));
  }
  triggerDownload(new Blob([`\ufeff${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' }), filename.endsWith('.csv') ? filename : `${filename}.csv`);
  return lines.length - 1;
}

export async function downloadExcel(filename, columns, rows, sheetName = 'Sheet1') {
  const XLSX = await import('xlsx');
  const data = rows.map((row) => {
    const obj = {};
    for (const c of columns) {
      obj[c.label] = typeof c.key === 'function' ? c.key(row) : row[c.key] ?? '';
    }
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = columns.map(() => ({ wch: 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
  return rows.length;
}

export function downloadPDFTable(title, columns, rows, subtitle = '') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(138, 90, 31);
  doc.text('Events by Khadija', 40, 44);
  doc.setFontSize(13);
  doc.setTextColor(60, 48, 40);
  doc.text(title, 40, 66);
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 110, 100);
    doc.text(subtitle, 40, 82);
  }
  autoTable(doc, {
    startY: subtitle ? 94 : 78,
    head: [columns.map((c) => c.label)],
    body: rows.map((row) => columns.map((c) => String(typeof c.key === 'function' ? c.key(row) : row[c.key] ?? ''))),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [185, 143, 62], textColor: 255 },
    alternateRowStyles: { fillColor: [251, 246, 236] },
  });
  doc.save(`${title.replace(/\s+/g, '_').toLowerCase()}.pdf`);
  return rows.length;
}

export function printTable(title, columns, rows, footerHtml = '') {
  const win = window.open('', '_blank', 'width=1100,height=800');
  if (!win) return;
  const head = columns.map((c) => `<th>${c.label}</th>`).join('');
  const body = rows
    .map((row) => `<tr>${columns.map((c) => `<td>${String(typeof c.key === 'function' ? c.key(row) : row[c.key] ?? '').replace(/</g, '&lt;')}</td>`).join('')}</tr>`)
    .join('');
  win.document.write(`<!DOCTYPE html><html><head><title>${title}</title><style>
    body{font-family:Arial,sans-serif;color:#43352C;padding:24px}
    h1{font-family:Georgia,serif;color:#8A5A1F;margin:0 0 4px}
    .sub{color:#8a7a68;margin-bottom:16px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th{background:#B98F3E;color:#fff;text-align:left;padding:8px}
    td{border-bottom:1px solid #EAD9B0;padding:7px 8px}
    tr:nth-child(even) td{background:#FBF6EC}
    tfoot td{font-weight:bold;border-top:2px solid #B98F3E}
  </style></head><body>
    <h1>Events by Khadija</h1><div class="sub">${title} · Generated ${new Date().toLocaleString()}</div>
    <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${footerHtml ? `<tfoot>${footerHtml}</tfoot>` : ''}</table>
    <script>window.onload=()=>window.print()</script>
  </body></html>`);
  win.document.close();
}

export function downloadPaymentReceipt(payment, eventName = '') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(255, 251, 245);
  doc.rect(0, 0, 595, 842, 'F');
  doc.setDrawColor(185, 143, 62);
  doc.setLineWidth(2);
  doc.rect(24, 24, 547, 794);
  doc.setFont('times', 'italic');
  doc.setFontSize(30);
  doc.setTextColor(167, 90, 102);
  doc.text('Events by Khadija', 297, 90, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(147, 112, 43);
  doc.text('LUXURY EVENT MANAGEMENT', 297, 112, { align: 'center' });
  doc.setFontSize(16);
  doc.setTextColor(67, 53, 44);
  doc.text('Payment Receipt', 297, 150, { align: 'center' });
  doc.setDrawColor(220, 192, 136);
  doc.line(120, 168, 475, 168);

  const rows = [
    ['Receipt No.', payment.payment_code || payment.id?.slice(0, 8) || '—'],
    ['Date', fmtDate(payment.payment_date)],
    ['Received from', payment.client_name || 'Client'],
    ['Event', eventName || payment.event_name || '—'],
    ['Description', `${payment.type || 'Payment'} payment via ${payment.method || 'Cash'}`],
    ['Reference', payment.reference || '—'],
    ['Status', payment.status || 'completed'],
  ];
  let y = 210;
  doc.setFontSize(12);
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(122, 90, 31);
    doc.text(label, 110, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(67, 53, 44);
    doc.text(String(value ?? '—'), 260, y);
    y += 30;
  }
  y += 14;
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(122, 90, 31);
  doc.text('Amount Received', 110, y);
  doc.setFontSize(20);
  doc.setTextColor(51, 40, 32);
  doc.text(money(payment.amount), 485, y, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(140, 122, 104);
  doc.text('Thank you for choosing Events by Khadija.', 297, 730, { align: 'center' });
  doc.save(`receipt-${payment.payment_code || 'payment'}.pdf`);
}
