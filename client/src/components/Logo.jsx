import { Link } from 'react-router-dom';

export default function Logo({ to = '/', dark = false, size = 'md' }) {
  const markSize = size === 'lg' ? 32 : 28;
  const textCls = size === 'lg' ? 'text-xl' : 'text-[18px]';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-offset-4">
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill={dark ? '#ffffff' : '#111111'} />
        <rect x="8" y="9" width="16" height="3" rx="1.5" fill={dark ? '#111111' : '#ffffff'} />
        <rect x="14.5" y="12" width="3" height="11" rx="1.5" fill={dark ? '#111111' : '#ffffff'} />
        <circle cx="22" cy="21" r="2.25" fill="#c1121f" />
      </svg>
      <span className={`font-bold leading-none tracking-[-0.02em] ${textCls} ${dark ? 'text-white' : 'text-[#111111]'}`}>
        MeroTable
      </span>
    </Link>
  );
}
