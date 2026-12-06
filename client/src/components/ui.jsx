export function Spinner({ className = '' }) {
  return (
    <div className={`flex items-center justify-center py-16 ${className}`} role="status" aria-label="Loading">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#f5f5f5] border-t-[#c1121f]" />
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafa]">
      <Spinner />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#111111]/[0.12] bg-[#ffffff] px-6 py-12 text-center">
      {Icon && (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#f5f5f5] text-[#6b6b6b]">
          <Icon size={18} strokeWidth={1.5} />
        </span>
      )}
      <p className="text-sm font-medium text-[#111111]">{title}</p>
      {hint && <p className="mt-1 max-w-xs text-sm text-[#6b6b6b]">{hint}</p>}
    </div>
  );
}

export function VegBadge({ isVeg, className = '' }) {
  const color = isVeg ? 'border-[#15803d] text-[#15803d]' : 'border-[#b91c1c] text-[#b91c1c]';
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] bg-[#ffffff] ${color} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
    </span>
  );
}

/** Genuine live status dot — gentle pulse strictly on active realtime telemetry */
export function LiveDot({ tone = 'live', pulse = false }) {
  const color =
    tone === 'flame'
      ? 'bg-[#c1121f]'
      : tone === 'amber'
        ? 'bg-[#a16207]'
        : tone === 'danger'
          ? 'bg-[#b91c1c]'
          : 'bg-[#15803d]';

  return (
    <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
      {pulse && <span className={`absolute inline-flex h-full w-full rounded-full opacity-70 animate-live-ping ${color}`} />}
      <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
    </span>
  );
}

const STATUS_STYLES = {
  pending: { pill: 'bg-[#f5f5f5] text-[#525252]', dot: 'bg-[#6b6b6b]' },
  preparing: { pill: 'bg-[#fdf2f3] text-[#a10e19]', dot: 'bg-[#c1121f]' },
  ready: { pill: 'bg-[#ebf7ef] text-[#15803d]', dot: 'bg-[#15803d]' },
  served: { pill: 'bg-[#edf2fa] text-[#1d4ed8]', dot: 'bg-[#1d4ed8]' },
  available: { pill: 'bg-[#ebf7ef] text-[#15803d]', dot: 'bg-[#15803d]' },
  occupied: { pill: 'bg-[#fdf2f3] text-[#a10e19]', dot: 'bg-[#c1121f]' },
  calling: { pill: 'bg-[#fdecec] text-[#b91c1c]', dot: 'bg-[#b91c1c]' },
  active: { pill: 'bg-[#ebf7ef] text-[#15803d]', dot: 'bg-[#15803d]' },
  suspended: { pill: 'bg-[#fdecec] text-[#b91c1c]', dot: 'bg-[#b91c1c]' },
};

export function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.pending;
  const text = label || (status ? status.charAt(0).toUpperCase() + status.slice(1) : '');
  return (
    <span className={`badge ${style.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {text}
    </span>
  );
}

export function TableTag({ number, status, live = false, className = '' }) {
  const tone =
    status === 'calling'
      ? 'danger'
      : status === 'occupied'
        ? 'flame'
        : status === 'available' || status === 'live'
          ? 'live'
          : null;

  return (
    <span className={`table-tag ${className}`}>
      {tone && <LiveDot tone={tone} pulse={live} />}
      <span>{number}</span>
    </span>
  );
}

export function Switch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 disabled:opacity-45 ${
        checked ? 'bg-[#15803d]' : 'bg-[#d4d4d4]'
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#ffffff] shadow-[0_1px_2px_rgba(31,27,22,0.18)] transition-transform duration-150 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
