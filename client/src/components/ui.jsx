export function Spinner({ className = '' }) {
  return (
    <div className={`flex items-center justify-center py-16 ${className}`}>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-200 border-t-amber-500" />
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white/60 px-6 py-10 text-center">
      {Icon && <Icon size={32} className="mb-3 text-stone-300" />}
      <p className="font-semibold text-stone-500">{title}</p>
      {hint && <p className="mt-1 text-sm text-stone-400">{hint}</p>}
    </div>
  );
}

export function VegBadge({ isVeg, className = '' }) {
  const color = isVeg ? 'border-emerald-600 text-emerald-600' : 'border-red-600 text-red-600';
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-2 bg-white ${color} ${className}`}
    >
      <span className="h-2 w-2 rounded-full bg-current" />
    </span>
  );
}

const STATUS_STYLES = {
  pending: 'bg-stone-100 text-stone-700',
  preparing: 'bg-amber-100 text-amber-800',
  ready: 'bg-emerald-100 text-emerald-800',
  served: 'bg-sky-100 text-sky-800',
  available: 'bg-emerald-100 text-emerald-800',
  occupied: 'bg-amber-100 text-amber-800',
  calling: 'bg-red-100 text-red-700',
  active: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-red-100 text-red-700',
};

export function StatusBadge({ status, label }) {
  return (
    <span className={`badge capitalize ${STATUS_STYLES[status] || 'bg-stone-100 text-stone-700'}`}>{label || status}</span>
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
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${checked ? 'bg-emerald-500' : 'bg-stone-300'}`}
    >
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}
