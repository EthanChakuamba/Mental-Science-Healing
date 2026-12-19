export function StatCard({ title, value, sub, tone = 'forest' }) {
  const tones = {
    forest: 'bg-forest text-sand',
    gold: 'bg-gold-soft text-ink',
    sage: 'bg-sage-light/50 text-ink',
    terracotta: 'bg-terracotta-soft text-ink',
  };
  return (
    <div className={`card !bg-opacity-90 ${tones[tone]}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{title}</p>
      <p className="mt-2 text-3xl font-serif">{value}</p>
      {sub && <p className="mt-1 text-xs opacity-75">{sub}</p>}
    </div>
  );
}

export function TierBadge({ tier }) {
  const map = {
    free: 'bg-sand-deep text-muted',
    herb_buyer: 'bg-gold-soft text-gold',
    premium: 'bg-forest text-sand',
  };
  const labels = { free: 'Free', herb_buyer: 'Herb Buyer', premium: 'Premium' };
  return <span className={`badge ${map[tier] || map.free}`}>{labels[tier] || tier}</span>;
}

export function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-6" onClick={onClose}>
      <div
        className={`bg-white w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-sand-deep px-5 py-4 sticky top-0 bg-white z-10">
          <h3 className="font-serif text-lg">{title}</h3>
          <button onClick={onClose} className="p-2 text-muted hover:text-ink min-h-[44px] min-w-[44px]" aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <div className="mb-4">
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center py-16 text-muted gap-3">
      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
        <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="4" className="opacity-75" />
      </svg>
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <div className="rounded-lg bg-terracotta-soft border border-terracotta/40 text-terracotta px-4 py-3 text-sm mb-4">
      {children}
    </div>
  );
}

export function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="table-td text-center text-muted py-8">
        {children}
      </td>
    </tr>
  );
}

export function downloadCsv(filename, headers, rows) {
  const escape = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
