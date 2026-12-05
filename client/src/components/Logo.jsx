import { UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ to = '/', dark = false, size = 'md' }) {
  const box = size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <span className={`${box} flex items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-sm`}>
        <UtensilsCrossed size={size === 'lg' ? 22 : 18} />
      </span>
      <span className={`font-display text-xl font-bold tracking-tight ${dark ? 'text-white' : 'text-stone-900'}`}>
        Mero<span className="text-amber-500">Table</span>
      </span>
    </Link>
  );
}
