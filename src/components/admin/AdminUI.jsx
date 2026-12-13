import { useEffect } from 'react';
import { X, Search, FileText, FileSpreadsheet, Printer, Download, ChevronLeft, ChevronRight } from 'lucide-react';

/* Shared admin building blocks. Brand tokens come from tailwind.config and
   .input-field / .btn-primary in index.css, so every module matches. */

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="admin-enter flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="font-playfair text-2xl sm:text-3xl font-semibold text-ink">{title}</h1>
        {subtitle && <p className="text-stone-500 mt-1 text-sm sm:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'gold', index = 0 }) {
  const tones = {
    gold: 'bg-champagne-100 text-champagne-700',
    rose: 'bg-rosegold-100 text-rosegold-700',
    sage: 'bg-sage-100 text-sage-700',
    blush: 'bg-blush-light text-rosegold-600',
  };
  return (
    <div className="card admin-enter p-5 transition-transform duration-300 hover:-translate-y-0.5" style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 truncate">{label}</p>
          <p className="font-playfair text-2xl sm:text-[1.7rem] font-semibold text-ink mt-1.5 truncate">{value}</p>
          {sub && <p className="text-xs text-stone-500 mt-1">{sub}</p>}
        </div>
        {Icon && (
          <div className={`h-11 w-11 shrink-0 rounded-full flex items-center justify-center ${tones[tone] || tones.gold}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  );
}

export function Badge({ tone = 'bg-beige text-stone-700', children }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${tone}`}>
      {children}
    </span>
  );
}

export function Modal({ open, title, subtitle, onClose, children, footer, size = '2xl' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = {
    md: 'max-w-lg',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
    '6xl': 'max-w-6xl',
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-[#2E2118]/55 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className={`relative w-full ${widths[size] || widths['2xl']} max-h-[94vh] flex flex-col bg-ivory rounded-t-3xl sm:rounded-3xl border border-champagne-200 shadow-soft overflow-hidden`} style={{ animation: 'pageIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) both' }}>
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-4 sm:py-5 border-b border-champagne-200 bg-gradient-to-r from-champagne-50 to-rosegold-50 shrink-0">
          <div className="min-w-0">
            <h2 className="font-playfair text-lg sm:text-xl font-semibold text-ink truncate">{title}</h2>
            {subtitle && <p className="text-sm text-stone-500 mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-stone-500 hover:text-rosegold-600 hover:bg-white border border-transparent hover:border-champagne-200 transition-colors">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 sm:px-7 py-5">{children}</div>
        {footer && <div className="px-5 sm:px-7 py-4 border-t border-champagne-200 bg-white/60 flex flex-wrap justify-end gap-2.5 shrink-0">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = false, loading = false, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      size="md"
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn-secondary" disabled={loading}>Cancel</button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white rounded-full transition-colors disabled:opacity-50 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-gradient-to-r from-primary-500 to-primary-600 hover:from-rosegold-500 hover:to-rosegold-600 shadow-gold'}`}
          >
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm sm:text-base text-stone-600 leading-relaxed">{message}</p>
    </Modal>
  );
}

export function Field({ label, children, className = '', hint }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-sm font-medium text-ink mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-stone-400 mt-1">{hint}</span>}
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input-field pl-10" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message, children }) {
  return (
    <div className="text-center py-16 px-6">
      {Icon && (
        <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-blush-light border border-rosegold-100 flex items-center justify-center text-rosegold-500">
          <Icon size={28} />
        </div>
      )}
      <p className="font-playfair text-xl font-semibold text-ink mb-1.5">{title}</p>
      {message && <p className="text-sm text-stone-500 max-w-md mx-auto leading-relaxed">{message}</p>}
      {children && <div className="mt-5 flex justify-center">{children}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading records…' }) {
  return (
    <div className="card admin-enter p-6 sm:p-8" role="status" aria-label={label}>
      <div className="flex items-center gap-4 mb-6">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-primary-600 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="skeleton h-4 w-2/5" />
          <div className="skeleton h-3 w-3/5" />
        </div>
      </div>
      <div className="space-y-3">
        {[100, 85, 92, 70].map((w) => (
          <div key={w} className="skeleton h-12" style={{ width: `${w}%` }} />
        ))}
      </div>
      <p className="text-sm text-stone-500 mt-5">{label}</p>
    </div>
  );
}

export function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-t border-champagne-200 bg-champagne-50/60">
      <p className="text-xs sm:text-sm text-stone-500">Page {page} of {totalPages}</p>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium rounded-full border border-champagne-300 bg-white text-ink hover:bg-beige disabled:opacity-40 transition-colors">
          <ChevronLeft size={15} /> Prev
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium rounded-full border border-champagne-300 bg-white text-ink hover:bg-beige disabled:opacity-40 transition-colors">
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export function IconButton({ title, onClick, children, danger = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`h-8 w-8 inline-flex items-center justify-center rounded-full border transition-all duration-200 hover:scale-110 active:scale-95 ${danger ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-champagne-200 text-stone-500 hover:text-rosegold-600 hover:bg-rosegold-50 hover:border-rosegold-200'}`}
    >
      {children}
    </button>
  );
}

export function ExportButtons({ onCsv, onExcel, onPdf, onPrint, disabled = false }) {
  const btn = 'inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-full border border-champagne-300 bg-white text-ink hover:bg-beige disabled:opacity-40 transition-colors';
  return (
    <div className="flex flex-wrap gap-2">
      {onCsv && <button type="button" disabled={disabled} onClick={onCsv} className={btn}><Download size={15} /> CSV</button>}
      {onExcel && <button type="button" disabled={disabled} onClick={onExcel} className={btn}><FileSpreadsheet size={15} /> Excel</button>}
      {onPdf && <button type="button" disabled={disabled} onClick={onPdf} className={btn}><FileText size={15} /> PDF</button>}
      {onPrint && <button type="button" disabled={disabled} onClick={onPrint} className={btn}><Printer size={15} /> Print</button>}
    </div>
  );
}

export function Th({ children, onSort, sortKey, currentSort, className = '' }) {
  const active = sortKey && currentSort?.key === sortKey;
  return (
    <th className={`px-3.5 sm:px-4 py-3 text-left text-[11px] sm:text-xs font-semibold text-stone-500 uppercase tracking-wide whitespace-nowrap ${className}`}>
      {onSort ? (
        <button type="button" onClick={() => onSort(sortKey)} className={`inline-flex items-center gap-1 hover:text-rosegold-600 ${active ? 'text-rosegold-600' : ''}`}>
          {children}
          {active && <span aria-hidden="true">{currentSort.dir === 'asc' ? '↑' : '↓'}</span>}
        </button>
      ) : children}
    </th>
  );
}

export function sortRows(rows, sort) {
  if (!sort?.key) return rows;
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = a[sort.key];
    const bv = b[sort.key];
    const an = parseFloat(av);
    const bn = parseFloat(bv);
    if (Number.isFinite(an) && Number.isFinite(bn) && av !== '' && bv !== '') return (an - bn) * dir;
    return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
  });
}

export function nextSort(current, key) {
  if (current?.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: 'asc' };
}
