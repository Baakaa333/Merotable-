import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Check,
  ChefHat,
  ConciergeBell,
  Flame,
  MapPin,
  Menu,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Store,
  X,
  Zap,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { LiveDot, VegBadge } from '../components/ui.jsx';
import api from '../lib/api.js';
import { DEFAULT_SITE_CONFIG } from '../lib/contact.js';

const HERO_SLIDES = [
  {
    id: 'qr-menu',
    title: 'Instant QR Table Menu',
    description:
      'Guests scan the tabletop QR code to browse crisp dishes and order directly from their phone — no app download, no forced login, and live menu updates.',
    image: '/dishes/dish-1.jpg',
    alt: 'Overhead bowl of ramen noodles with soft-boiled egg, greens, and wooden chopsticks',
  },
  {
    id: 'kitchen-display',
    title: 'Live Kitchen Display',
    description:
      'Orders hit the kitchen screen immediately with an audio chime, live elapsed timers, and single-tap status updates from firing to ready at the pass.',
    image: '/dishes/dish-2.jpg',
    alt: 'Overhead ceramic bowl of spicy prawn laksa noodles with red chili and lemon',
  },
  {
    id: 'staff-calls',
    title: 'One-Tap Staff Calls',
    description:
      'Water, cutlery, or the bill — floor staff claim table requests in real time so every guest is looked after promptly without duplicated trips.',
    image: '/dishes/dish-3.jpg',
    alt: 'Overhead plate of prawn pad thai with lime, bean sprouts, peanuts, and chili',
  },
  {
    id: 'live-bills',
    title: 'Live Table Bills',
    description:
      'Every ordered dish rolls into an itemized table bill in NPR with instant cancellation sync, payment QR support, and permanent daily closing history.',
    image: '/dishes/dish-4.jpg',
    alt: 'Overhead stoneware bowl of fresh green noodle salad with tomatoes and herbs',
  },
];

const CAPABILITIES = [
  {
    key: 'qr',
    icon: QrCode,
    title: 'Instant QR ordering',
    text: 'Guests scan the table QR to browse a fast mobile menu with no app download and no forced sign-in.',
    previewTitle: 'Table 04 · Guest menu',
    previewMeta: 'Zero-login mobile browser',
    previewLine: 'Scan → Pick dishes → Sent to kitchen in 3 taps',
  },
  {
    key: 'kds',
    icon: ChefHat,
    title: 'Live kitchen display',
    text: 'Tickets land with an audio chime, live elapsed timers, and single-tap status updates.',
    previewTitle: 'Ticket #48A2 · Hot pass',
    previewMeta: 'Live elapsed timer and chime',
    previewLine: '2× Steam Chicken Momo · 1× Iced Americano',
  },
  {
    key: 'calls',
    icon: Bell,
    title: 'Coordinated staff calls',
    text: 'Water, cutlery, or the bill — floor staff claim requests in real time so trips are never duplicated.',
    previewTitle: 'Table 07 · Water requested',
    previewMeta: 'Claimed by Aarav · On the way',
    previewLine: 'Instant alert across floor devices',
  },
  {
    key: 'sync',
    icon: Zap,
    title: 'Real-time synchronization',
    text: 'Stock availability, order progress, and table bills stay aligned across every device on the floor.',
    previewTitle: '86’d item sync · Instant',
    previewMeta: 'Live broadcast',
    previewLine: 'Switch off one dish and guest menus grey it out immediately',
  },
  {
    key: 'tenant',
    icon: ShieldCheck,
    title: 'Isolated workspaces',
    text: 'Each restaurant runs in its own multi-tenant workspace with separate Admin, Kitchen, and Staff roles.',
    previewTitle: 'Role-based workspaces',
    previewMeta: 'Admin · Kitchen · Staff Floor',
    previewLine: 'Scoped tokens and isolated tenant data',
  },
  {
    key: 'hospitality',
    icon: Store,
    title: 'Built for everyday service',
    text: 'Designed for cafés, dining rooms, and busy kitchens running on existing phones and tablets.',
    previewTitle: 'Start day · End day · NPR bills',
    previewMeta: 'Daily revenue closing history',
    previewLine: 'Printable QR cards and itemized table settlement',
  },
];

const DEMO_MENU = [
  { id: 'momo', name: 'Steam Chicken Momo', meta: 'House achar · 10 pcs', price: 240, isVeg: false, image: '/dishes/dish-1.jpg' },
  { id: 'americano', name: 'Iced Americano', meta: 'Double shot · Himalayan roast', price: 180, isVeg: true, image: '/dishes/dish-2.jpg' },
  { id: 'thukpa', name: 'Veg Thukpa', meta: 'Hand-pulled noodles · greens', price: 220, isVeg: true, image: '/dishes/dish-4.jpg' },
];

const TABLE_PRESETS = {
  'Table 04': {
    ticketId: '#48A2',
    startSeconds: 252,
    statusIdx: 1,
    quantities: { momo: 2, americano: 1, thukpa: 0 },
    call: null,
  },
  'Table 07': {
    ticketId: '#48A9',
    startSeconds: 74,
    statusIdx: 0,
    quantities: { momo: 1, americano: 0, thukpa: 2 },
    call: 'Water requested',
  },
  'Table 11': {
    ticketId: '#48B1',
    startSeconds: 498,
    statusIdx: 2,
    quantities: { momo: 0, americano: 2, thukpa: 1 },
    call: null,
  },
};

const FLOOR_PREVIEW = [
  { id: 'T-01', seats: 2, status: 'available', bill: 0, note: 'Ready for next guests' },
  { id: 'T-02', seats: 4, status: 'occupied', bill: 1240, note: '2× Momo, 2× Latte · Preparing' },
  { id: 'T-03', seats: 4, status: 'calling', bill: 860, note: 'Water requested · Waiter claimed' },
  { id: 'T-04', seats: 6, status: 'occupied', bill: 2480, note: 'Family dinner · Served' },
  { id: 'T-05', seats: 2, status: 'ready', bill: 520, note: 'Iced Americano ready at pass' },
  { id: 'T-06', seats: 4, status: 'available', bill: 0, note: 'Reset 2m ago' },
];

const STATUS_SEQUENCE = ['pending', 'preparing', 'ready'];

function formatClock(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/* --------------------- Video-Matched Orbital Hero --------------------- */
const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#live-floor', label: 'Live Floor' },
  { href: '#about', label: 'About us' },
  { href: '#features', label: 'Capabilities' },
];

function OrbitalHero() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const timerRef = useRef(null);

  const count = HERO_SLIDES.length;
  const activeIdx = ((step % count) + count) % count;
  const active = HERO_SLIDES[activeIdx];

  useEffect(() => {
    if (paused || mobileNavOpen) return;
    timerRef.current = setInterval(() => {
      if (!document.hidden) setStep((s) => s + 1);
    }, 4200);
    return () => clearInterval(timerRef.current);
  }, [paused, mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    const mql = window.matchMedia('(min-width: 768px)');
    const onMediaChange = (e) => {
      if (e.matches) setMobileNavOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    mql.addEventListener('change', onMediaChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      mql.removeEventListener('change', onMediaChange);
    };
  }, [mobileNavOpen]);

  const selectSlide = (targetIdx) => {
    const cur = ((step % count) + count) % count;
    if (targetIdx === cur) return;
    let delta = (targetIdx - cur + count) % count;
    if (delta === count - 1) delta = -1;
    setStep((s) => s + delta);
  };

  const closeMobileNav = () => setMobileNavOpen(false);

  // Continuous wheel rotation (-90deg per step, shortest path, zero wrap glitch)
  const wheelDeg = -step * 90;

  return (
    <>
      <section
        id="home"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative overflow-hidden bg-white"
      >
        {/* Sweeping bold crimson right-edge arc matching reference video */}
        <svg
          viewBox="0 0 480 900"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[28%] min-w-[240px] max-w-[440px] lg:block"
        >
          <path d="M295,0 C65,215 65,685 295,900 L480,900 L480,0 Z" fill="#c1121f" />
        </svg>

        {/* Mobile subtle crimson bottom-right accent arc */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-[#c1121f] sm:h-72 sm:w-72 lg:hidden"
        />

        {/* Minimal Floating Top Navigation — exact video rhythm, No Sign In button */}
        <header className="relative z-30 mx-auto flex h-20 max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-24 sm:px-8 lg:px-14">
          <Logo />

          {/* Desktop & Tablet Horizontal Navigation */}
          <nav
            className="hidden items-center gap-6 md:flex lg:mr-[21%] lg:gap-7 xl:gap-9"
            aria-label="Main navigation"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap text-[15px] font-medium text-[#111111] transition-colors hover:text-[#c1121f]"
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/contact"
              className="whitespace-nowrap text-[15px] font-medium text-[#111111] transition-colors hover:text-[#c1121f]"
            >
              Contact
            </Link>
          </nav>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#111111] transition-colors hover:border-neutral-300 hover:bg-neutral-50 md:hidden"
          >
            {mobileNavOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
          </button>
        </header>

        {/* Hero Split Content */}
        <div className="relative z-20 mx-auto grid max-w-[1320px] items-center gap-10 px-4 pb-14 pt-2 sm:px-8 sm:pb-16 sm:pt-4 lg:min-h-[660px] lg:grid-cols-[1fr_1.05fr] lg:gap-6 lg:px-14 lg:pb-20 lg:pt-2">
          {/* Left Column: Stacked label, animated title & copy, 4 circular thumbnails with sliding crimson bar */}
          <div className="min-w-0 w-full max-w-[520px]">
            <p className="text-[32px] font-medium leading-[1.04] tracking-[-0.03em] text-[#111111] sm:text-[44px]">
              Today’s
              <br />
              service
            </p>

            {/* Animated active slide title & description */}
            <div key={active.id} className="mt-6 min-h-[164px] animate-copy-in sm:mt-10 sm:min-h-[164px]">
              <h1 className="text-[30px] font-bold leading-[1.08] tracking-[-0.03em] text-[#111111] sm:text-[44px] lg:text-[48px]">
                {active.title}
              </h1>
              <p className="mt-3.5 max-w-[440px] text-[14.5px] leading-[1.65] text-[#4b4b4b] sm:mt-4 sm:text-[15px] sm:leading-[1.68]">
                {active.description}
              </p>
            </div>

            {/* Quiet action link row */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/contact" className="btn-primary group h-11 px-5 sm:px-6">
                Get in touch
                <ArrowRight size={16} strokeWidth={1.75} className="transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
              <a href="#live-floor" className="btn-secondary h-11 px-4 sm:px-5">
                Try live floor
              </a>
            </div>

            {/* 4 Circular Thumbnails + Percentage-Aligned Sliding Crimson Underline Indicator */}
            <div className="mt-9 w-full max-w-[340px] sm:mt-12">
              <div className="relative grid grid-cols-4 pb-4">
                {HERO_SLIDES.map((slide, idx) => {
                  const isSelected = idx === activeIdx;
                  return (
                    <div key={slide.id} className="flex items-center justify-center px-1.5 sm:px-2">
                      <button
                        type="button"
                        onClick={() => selectSlide(idx)}
                        aria-label={slide.title}
                        aria-pressed={isSelected}
                        className={`group relative aspect-square w-full max-w-[72px] overflow-hidden rounded-full bg-white shadow-[0_6px_18px_rgba(17,17,17,0.12)] transition-transform duration-300 ${
                          isSelected ? 'scale-105 ring-2 ring-[#c1121f]/25' : 'opacity-85 hover:scale-105 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={slide.image}
                          alt={slide.alt}
                          className="h-full w-full scale-[1.08] object-cover"
                        />
                      </button>
                    </div>
                  );
                })}

                {/* Animated sliding crimson underline bar directly beneath active thumbnail */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[3px] w-1/4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: `translateX(${activeIdx * 100}%)` }}
                >
                  <span className="mx-auto block h-full w-8 rounded-full bg-[#c1121f] sm:w-9" />
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Giant Orbital Rotating Dish Wheel Straddling the Crimson Arc */}
          <div className="relative flex items-center justify-center py-4 lg:h-[580px] lg:py-0">
            {/* Mobile / Tablet clean fluid rotating focal bowl */}
            <div className="relative aspect-square w-[min(78vw,360px)] lg:hidden">
              {HERO_SLIDES.map((slide, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <div
                    key={slide.id}
                    className="dish-orbit-stage absolute inset-0 overflow-hidden rounded-full bg-white shadow-[0_24px_60px_rgba(17,17,17,0.22)]"
                    style={{
                      transform: isSelected ? 'rotate(0deg) scale(1)' : 'rotate(-45deg) scale(0.84)',
                      opacity: isSelected ? 1 : 0,
                      pointerEvents: isSelected ? 'auto' : 'none',
                    }}
                  >
                    <img src={slide.image} alt={slide.alt} className="h-full w-full scale-[1.06] object-cover" />
                  </div>
                );
              })}
            </div>

            {/* Desktop True Continuous Orbital Wheel (pivot sits 560px right of dish center, strict 0,0 origin) */}
            <div className="relative hidden h-full w-full lg:block">
              <div
                className="dish-orbit-stage absolute top-1/2 h-0 w-0"
                style={{
                  left: 'calc(50% + 560px)',
                  transformOrigin: '0 0',
                  transform: `rotate(${wheelDeg}deg)`,
                }}
              >
                {HERO_SLIDES.map((slide, idx) => {
                  const isSelected = idx === activeIdx;
                  return (
                    <div
                      key={slide.id}
                      className="absolute left-0 top-0 h-0 w-0"
                      style={{
                        transformOrigin: '0 0',
                        transform: `rotate(${idx * 90}deg) translateX(-560px)`,
                      }}
                    >
                      <div
                        className="dish-orbit-stage absolute -left-[255px] -top-[255px] h-[510px] w-[510px] overflow-hidden rounded-full bg-white shadow-[0_32px_70px_rgba(17,17,17,0.24)] xl:-left-[280px] xl:-top-[280px] xl:h-[560px] xl:w-[560px]"
                        style={{
                          opacity: isSelected ? 1 : 0.08,
                          transform: isSelected ? 'scale(1)' : 'scale(0.84)',
                        }}
                      >
                        <img
                          src={slide.image}
                          alt={slide.alt}
                          className="h-full w-full scale-[1.06] object-cover"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          {/* Subtle backdrop overlay */}
          <div
            aria-hidden="true"
            onClick={closeMobileNav}
            className="fixed inset-0 bg-[#111111]/35 backdrop-blur-[2px] animate-fade-in"
          />

          {/* Solid white drawer panel */}
          <div
            id="mobile-nav"
            className="fixed inset-y-0 right-0 z-10 flex w-full max-w-[300px] flex-col bg-white shadow-2xl animate-slide-left"
          >
            <div className="flex h-20 items-center justify-between border-b border-neutral-200/80 px-5">
              <div onClick={closeMobileNav}>
                <Logo />
              </div>
              <button
                type="button"
                onClick={closeMobileNav}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#111111] transition-colors hover:border-neutral-300 hover:bg-neutral-50"
              >
                <X size={20} strokeWidth={1.75} />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-5" aria-label="Mobile navigation links">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeMobileNav}
                  className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-3 text-[15px] font-medium text-[#111111] transition-colors hover:bg-[#fafafa] hover:text-[#c1121f]"
                >
                  <span>{item.label}</span>
                  <ArrowRight size={15} strokeWidth={1.6} className="text-neutral-400" />
                </a>
              ))}
            </nav>

            <div className="border-t border-neutral-200/80 p-4 safe-bottom">
              <Link to="/contact" onClick={closeMobileNav} className="btn-primary group h-11 w-full">
                <span>Contact</span>
                <ArrowRight size={16} strokeWidth={1.75} className="transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* --------------------- Live Interactive Floor Simulator --------------------- */
const KDS_STAGES = [
  { key: 'pending', label: 'Received' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
];

function InteractiveFloorPreview() {
  const [activeTable, setActiveTable] = useState('Table 04');
  const [quantities, setQuantities] = useState(TABLE_PRESETS['Table 04'].quantities);
  const [ticketItems, setTicketItems] = useState([
    { id: 'momo', name: 'Steam Chicken Momo', qty: 2, price: 240 },
    { id: 'americano', name: 'Iced Americano', qty: 1, price: 180 },
  ]);
  const [statusIdx, setStatusIdx] = useState(1);
  const [elapsed, setElapsed] = useState(TABLE_PRESETS['Table 04'].startSeconds);
  const [ticketVersion, setTicketVersion] = useState(1);
  const [syncPulseKey, setSyncPulseKey] = useState(0);
  const [staffCall, setStaffCall] = useState(null);

  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const switchTable = (name) => {
    const preset = TABLE_PRESETS[name];
    setActiveTable(name);
    setQuantities(preset.quantities);
    const items = DEMO_MENU.filter((m) => (preset.quantities[m.id] || 0) > 0).map((m) => ({
      id: m.id,
      name: m.name,
      qty: preset.quantities[m.id],
      price: m.price,
    }));
    setTicketItems(items);
    setStatusIdx(preset.statusIdx);
    setElapsed(preset.startSeconds);
    setStaffCall(preset.call);
    setTicketVersion((v) => v + 1);
  };

  const adjust = (id, delta) => {
    setQuantities((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + delta) }));
  };

  const selected = DEMO_MENU.filter((item) => (quantities[item.id] || 0) > 0);
  const selectedCount = selected.reduce((sum, item) => sum + quantities[item.id], 0);
  const draftTotal = selected.reduce((sum, item) => sum + item.price * quantities[item.id], 0);
  const ticketItemCount = ticketItems.reduce((sum, item) => sum + item.qty, 0);
  const ticketTotal = ticketItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const currentStatus = STATUS_SEQUENCE[statusIdx];

  const sendToKitchen = () => {
    if (selected.length === 0) return;
    setTicketItems(selected.map((item) => ({ id: item.id, name: item.name, qty: quantities[item.id], price: item.price })));
    setStatusIdx(0);
    setElapsed(0);
    setTicketVersion((v) => v + 1);
    setSyncPulseKey((k) => k + 1);
  };

  const advanceTicket = () => {
    setStatusIdx((prev) => (prev + 1) % STATUS_SEQUENCE.length);
    setSyncPulseKey((k) => k + 1);
  };

  const triggerWaterCall = () => {
    setStaffCall((prev) => (prev ? null : 'Water requested'));
    setSyncPulseKey((k) => k + 1);
  };

  const statusMeta = {
    pending: {
      label: 'Queued',
      detail: 'Waiting for kitchen to begin',
      action: 'Start preparing',
      badgeCls: 'border-white/15 bg-white/[0.06] text-neutral-200',
      dotCls: 'bg-neutral-300',
    },
    preparing: {
      label: 'Preparing',
      detail: 'Active on kitchen line',
      action: 'Mark ready',
      badgeCls: 'border-[#c1121f]/40 bg-[#c1121f]/15 text-[#ff9ea5]',
      dotCls: 'bg-[#c1121f]',
    },
    ready: {
      label: 'Ready for pass',
      detail: 'Floor staff notified to serve',
      action: 'Start next ticket',
      badgeCls: 'border-[#15803d]/45 bg-[#15803d]/20 text-emerald-300',
      dotCls: 'bg-[#16a34a]',
    },
  }[currentStatus];

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      {/* Top Workspace Bar: Refined Table Tabs */}
      <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-neutral-200 bg-[#fafafa] px-3 sm:px-6">
        <div className="-mb-px flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar" role="tablist" aria-label="Select dining table">
          {Object.entries(TABLE_PRESETS).map(([name, preset]) => {
            const isSelected = activeTable === name;
            const tabDot =
              preset.call
                ? 'bg-[#c1121f]'
                : preset.statusIdx === 2
                  ? 'bg-[#15803d]'
                  : 'bg-neutral-400';
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => switchTable(name)}
                className={`relative flex h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-[13px] font-medium transition-colors sm:px-3.5 ${
                  isSelected
                    ? 'border-[#c1121f] text-[#111111]'
                    : 'border-transparent text-[#6b6b6b] hover:text-[#111111]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-[#c1121f]' : tabDot}`} aria-hidden="true" />
                <span className="font-mono tabular-nums">{name}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 py-2 text-xs text-[#6b6b6b] sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#15803d]" aria-hidden="true" />
          <span className="font-mono tabular-nums">Real-time table sync</span>
        </div>

        {syncPulseKey > 0 && (
          <div key={syncPulseKey} className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden">
            <div className="h-full w-1/3 bg-[#c1121f] animate-signal-flow" />
          </div>
        )}
      </div>

      {/* Two-Panel Commercial Split */}
      <div className="grid divide-y divide-neutral-200 lg:grid-cols-[1.15fr_1fr] lg:divide-x lg:divide-y-0">
        {/* Left Panel: Guest Ordering Interface */}
        <div className="flex min-w-0 flex-col bg-white p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-neutral-100 pb-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6b6b6b]">Guest ordering</p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="text-base font-semibold text-[#111111]">{activeTable}</h3>
                <span className="font-mono text-xs tabular-nums text-[#6b6b6b]">
                  {selectedCount} {selectedCount === 1 ? 'item' : 'items'} selected
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={triggerWaterCall}
              aria-pressed={Boolean(staffCall)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors sm:h-8 ${
                staffCall
                  ? 'border-[#c1121f]/35 bg-[#fdf2f3] text-[#c1121f]'
                  : 'border-neutral-200 bg-white text-[#525252] hover:border-neutral-300 hover:text-[#111111]'
              }`}
            >
              <ConciergeBell size={14} strokeWidth={1.6} />
              <span>{staffCall ? 'Cancel staff call' : 'Call staff'}</span>
            </button>
          </div>

          <ul className="divide-y divide-neutral-100">
            {DEMO_MENU.map((item) => {
              const qty = quantities[item.id] || 0;
              return (
                <li key={item.id} className="flex items-center gap-2.5 py-3.5 first:pt-1 last:pb-1 sm:gap-3.5">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-11 w-11 shrink-0 rounded-lg border border-neutral-200/80 object-cover sm:h-12 sm:w-12"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-1.5 sm:items-center sm:gap-2">
                      <span className="mt-[3px] shrink-0 sm:mt-0">
                        <VegBadge isVeg={item.isVeg} />
                      </span>
                      <p className="text-sm font-semibold leading-snug text-[#111111] sm:truncate">{item.name}</p>
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-[#6b6b6b] sm:truncate">{item.meta}</p>
                    <p className="mt-1 font-mono text-xs font-medium tabular-nums text-[#111111] sm:hidden">
                      NPR {item.price}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
                    <span className="hidden font-mono text-[13px] font-medium tabular-nums text-[#111111] sm:inline">
                      NPR {item.price}
                    </span>

                    <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-[#fafafa] p-0.5">
                      <button
                        type="button"
                        onClick={() => adjust(item.id, -1)}
                        disabled={qty === 0}
                        aria-label={`Remove one ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#525252] transition-colors hover:bg-white hover:text-[#111111] disabled:opacity-35 sm:h-7 sm:w-7"
                      >
                        <Minus size={13} strokeWidth={1.75} />
                      </button>
                      <span
                        className={`w-6 text-center font-mono text-xs font-semibold tabular-nums sm:w-7 ${
                          qty > 0 ? 'text-[#111111]' : 'text-[#6b6b6b]'
                        }`}
                      >
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjust(item.id, 1)}
                        aria-label={`Add one ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#525252] transition-colors hover:bg-white hover:text-[#c1121f] sm:h-7 sm:w-7"
                      >
                        <Plus size={13} strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-auto border-t border-neutral-200/80 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#6b6b6b]">Order subtotal ({selectedCount} {selectedCount === 1 ? 'item' : 'items'})</span>
              <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#111111]">NPR {draftTotal}</span>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#6b6b6b]">Dispatches directly to the kitchen ticket queue.</p>
              <button
                type="button"
                onClick={sendToKitchen}
                disabled={selected.length === 0}
                className="btn-primary group h-11 w-full shrink-0 rounded-lg px-4 text-[13px] font-semibold sm:h-10 sm:w-auto"
              >
                <span>Send order to kitchen</span>
                <ArrowRight size={15} strokeWidth={1.75} className="transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Dark Charcoal Kitchen Display System */}
        <div className="flex min-w-0 flex-col bg-[#161616] p-4 text-white sm:p-6">
          {/* KDS Header */}
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-400">Kitchen display</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-base font-semibold tracking-tight text-white">
                  {TABLE_PRESETS[activeTable].ticketId}
                </span>
                <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-neutral-200">
                  {activeTable}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[11px] text-neutral-400">Elapsed</span>
              <div className="flex items-center gap-1.5 rounded-md border border-white/10 bg-[#202020] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    currentStatus === 'ready' ? 'bg-[#16a34a]' : elapsed >= 300 ? 'bg-[#c1121f]' : 'bg-neutral-300'
                  }`}
                  aria-hidden="true"
                />
                <span>{formatClock(elapsed)}</span>
              </div>
            </div>
          </div>

          {staffCall && (
            <div className="mb-4 flex animate-ticket-in items-center justify-between gap-2 rounded-lg border border-[#c1121f]/40 bg-[#c1121f]/15 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium text-[#ff9ea5]">
                <ConciergeBell size={14} strokeWidth={1.6} />
                <span>{activeTable}: {staffCall}</span>
              </span>
              <button
                type="button"
                onClick={() => setStaffCall(null)}
                className="rounded px-2 py-0.5 font-medium text-white transition-colors hover:bg-white/10"
              >
                Claim
              </button>
            </div>
          )}

          {/* Active Ticket Body */}
          <div
            key={`${activeTable}-${ticketVersion}`}
            className="flex flex-1 animate-ticket-in flex-col rounded-lg border border-white/10 bg-[#1e1e1e] p-3.5 sm:p-4"
          >
            {/* Status Header + 3-Step Preparation Progress Bar */}
            <div className="border-b border-white/10 pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.badgeCls}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotCls}`} aria-hidden="true" />
                  {statusMeta.label}
                </span>
                <span className="text-xs text-neutral-400">{statusMeta.detail}</span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Order preparation progress">
                {KDS_STAGES.map((stage, idx) => {
                  const completed = idx <= statusIdx;
                  const barColor = !completed
                    ? 'bg-white/10'
                    : currentStatus === 'ready'
                      ? 'bg-[#16a34a]'
                      : idx === statusIdx && currentStatus === 'preparing'
                        ? 'bg-[#c1121f]'
                        : 'bg-neutral-300';
                  return (
                    <div key={stage.key}>
                      <div className={`h-1 rounded-sm transition-colors duration-200 ${barColor}`} />
                      <p className={`mt-1.5 text-[11px] font-medium ${completed ? 'text-neutral-200' : 'text-neutral-500'}`}>
                        {stage.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ticket Line Items */}
            <ul className="flex-1 divide-y divide-white/[0.06] py-2 text-sm">
              {ticketItems.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 min-w-7 shrink-0 items-center justify-center rounded border border-white/10 bg-[#262626] px-1.5 font-mono text-xs font-semibold tabular-nums text-white">
                      {it.qty}×
                    </span>
                    <span className="truncate font-medium text-neutral-100">{it.name}</span>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-neutral-400">
                    NPR {it.price * it.qty}
                  </span>
                </li>
              ))}
            </ul>

            {/* Ticket Total & Kitchen Action */}
            <div className="mt-auto border-t border-white/10 pt-3.5">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="text-neutral-400">Ticket total ({ticketItemCount} {ticketItemCount === 1 ? 'item' : 'items'})</span>
                <span className="font-mono text-sm font-semibold tabular-nums text-white">NPR {ticketTotal}</span>
              </div>

              {currentStatus === 'ready' ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#15803d]/40 bg-[#15803d]/15 px-3 py-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
                    <Check size={15} strokeWidth={2} />
                    Order ready at kitchen pass
                  </span>
                  <button
                    type="button"
                    onClick={advanceTicket}
                    className="rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/15"
                  >
                    {statusMeta.action}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={advanceTicket}
                  className={`btn h-11 w-full rounded-lg text-[13px] font-semibold sm:h-10 ${
                    currentStatus === 'preparing'
                      ? 'bg-[#15803d] text-white hover:bg-[#116831]'
                      : 'bg-[#c1121f] text-white hover:bg-[#a10e19]'
                  }`}
                >
                  {currentStatus === 'pending' ? (
                    <Flame size={15} strokeWidth={1.75} />
                  ) : (
                    <Check size={15} strokeWidth={1.75} />
                  )}
                  <span>{statusMeta.action}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LiveFloorCard() {
  const [selectedId, setSelectedId] = useState('T-02');
  const selected = FLOOR_PREVIEW.find((t) => t.id === selectedId) || FLOOR_PREVIEW[1];

  return (
    <div className="min-w-0 overflow-hidden rounded-[20px] border border-neutral-200 bg-[#fafafa]">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200/80 bg-white px-4 py-3 sm:px-5">
        <span className="text-xs font-medium text-[#111111]">Floor snapshot</span>
        <span className="font-mono text-xs tabular-nums text-[#6b6b6b]">4 of 6 active</span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 p-3.5 sm:grid-cols-3 sm:gap-3 sm:p-4">
        {FLOOR_PREVIEW.map((t) => {
          const active = t.id === selectedId;
          const dotTone = t.status === 'calling' ? 'danger' : t.status === 'occupied' ? 'flame' : 'live';
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              aria-pressed={active}
              className={`flex min-w-0 flex-col rounded-xl border p-3 text-left transition-colors duration-150 ${
                active
                  ? 'border-[#111111] bg-white'
                  : 'border-neutral-200/90 bg-white/80 hover:border-neutral-300 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-medium text-[#111111]">{t.id}</span>
                <LiveDot tone={dotTone} pulse={false} />
              </div>
              <p className="mt-2 truncate font-mono text-sm font-medium tabular-nums text-[#111111]">
                {t.bill > 0 ? `NPR ${t.bill}` : 'Open'}
              </p>
              <p className="mt-0.5 text-xs text-[#6b6b6b]">{t.seats} seats</p>
            </button>
          );
        })}
      </div>

      <div
        key={selected.id}
        className="flex animate-ticket-in flex-wrap items-center justify-between gap-2.5 border-t border-neutral-200 bg-[#141414] px-4 py-3.5 text-white sm:flex-nowrap sm:px-5 sm:py-4"
      >
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs text-[#ff8f97]">
            {selected.id} · {selected.seats} seats
          </p>
          <p className="truncate text-sm font-medium text-white">{selected.note}</p>
        </div>
        <span className="shrink-0 rounded-md bg-white/10 px-2.5 py-1 font-mono text-xs tabular-nums text-white">
          {selected.bill > 0 ? `NPR ${selected.bill}` : 'Available'}
        </span>
      </div>
    </div>
  );
}

export default function Landing() {
  const [site, setSite] = useState(DEFAULT_SITE_CONFIG);
  const [activeCap, setActiveCap] = useState(CAPABILITIES[0].key);

  useEffect(() => {
    api
      .get('/public/site-config')
      .then(({ data }) => {
        if (data?.config) {
          setSite({
            ...DEFAULT_SITE_CONFIG,
            ...data.config,
            contact: { ...DEFAULT_SITE_CONFIG.contact, ...(data.config.contact || {}) },
          });
        }
      })
      .catch(() => {});
  }, []);

  const currentCap = CAPABILITIES.find((c) => c.key === activeCap) || CAPABILITIES[0];
  const CapIcon = currentCap.icon;

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#111111]">
      <main>
        {/* Reference-video-matched Orbital Hero */}
        <OrbitalHero />

        {/* Live Interactive Floor Simulator */}
        <section id="live-floor" className="border-t border-neutral-200/80 bg-[#fafafa] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="mb-7 max-w-2xl sm:mb-8">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#c1121f]">
                Live ordering workflow
              </p>
              <h2 className="mt-2.5 text-[26px] font-semibold leading-[1.12] tracking-[-0.025em] text-[#111111] sm:text-[40px]">
                <span className="block">{site.heroTitle}</span>
                <span className="block text-[#c1121f]">{site.heroHighlight}</span>
              </h2>
              <p className="mt-3 max-w-[54ch] text-[14.5px] leading-[1.6] text-[#525252] sm:text-[15px]">
                {site.heroSubtitle}
              </p>
            </div>
            <InteractiveFloorPreview />
          </div>
        </section>

        {/* About */}
        <section id="about" className="border-t border-neutral-200/80 bg-white py-14 sm:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
            <div className="min-w-0">
              <h2 className="text-[26px] font-bold tracking-[-0.025em] text-[#111111] sm:text-4xl">
                {site.aboutTitle}
              </h2>
              <p className="mt-4 max-w-[58ch] text-[14.5px] leading-relaxed text-[#525252] sm:text-[15px]">
                {site.aboutDescription}
              </p>
              {site.aboutLocation && (
                <p className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#111111]">
                  <MapPin size={16} strokeWidth={1.5} className="shrink-0 text-[#c1121f]" />
                  <span>{site.aboutLocation}</span>
                </p>
              )}

              <dl className="mt-8 divide-y divide-neutral-200/80 border-t border-neutral-200/80">
                <div className="py-4">
                  <dt className="text-sm font-semibold text-[#111111]">Rooted in Itahari</dt>
                  <dd className="mt-1 text-sm text-[#525252]">
                    Built for local cafés and dining rooms with NPR pricing and direct onboarding.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-[#111111]">Zero-app dining</dt>
                  <dd className="mt-1 text-sm text-[#525252]">
                    Guests scan, browse, and order from their phone browser with live kitchen updates.
                  </dd>
                </div>
                <div className="py-4 pb-0">
                  <dt className="text-sm font-semibold text-[#111111]">One live source of truth</dt>
                  <dd className="mt-1 text-sm text-[#525252]">
                    Guest menu, Kitchen Display, Staff Floor, and Admin billing stay synced in real time.
                  </dd>
                </div>
              </dl>
            </div>

            <LiveFloorCard />
          </div>
        </section>

        {/* Clients & Partner Kitchens */}
        {(site.clients?.length > 0 || site.kitchens?.length > 0) && (
          <section id="clients" className="border-t border-neutral-200/80 bg-[#fafafa] py-14 sm:py-24">
            <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-12 sm:px-8">
              {site.clients?.length > 0 && (
                <div>
                  <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                    <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#111111]">Our clients</h2>
                    <p className="text-sm text-[#6b6b6b]">Restaurants and cafés running live table service</p>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                    {site.clients.map((c, idx) => (
                      <div key={`${c.name}-${idx}`} className="lift-trigger min-w-0">
                        <div className="lift-surface card flex items-center justify-between gap-3 p-4 hover:border-neutral-300 sm:gap-4">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#111111] text-sm font-semibold text-white">
                              {c.name.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#111111]">{c.name}</p>
                              <p className="truncate text-xs text-[#6b6b6b]">
                                {c.subtitle}{c.location ? ` · ${c.location}` : ''}
                              </p>
                            </div>
                          </div>
                          <LiveDot tone="live" pulse={false} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {site.kitchens?.length > 0 && (
                <div>
                  <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                    <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#111111]">Partner kitchens</h2>
                    <p className="text-sm text-[#6b6b6b]">Kitchens powered by live order displays</p>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                    {site.kitchens.map((k, idx) => (
                      <div key={`${k.name}-${idx}`} className="lift-trigger min-w-0">
                        <div className="lift-surface card flex items-center justify-between gap-3 p-4 hover:border-neutral-300 sm:gap-4">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#fdf2f3] text-[#c1121f]">
                              <ChefHat size={18} strokeWidth={1.5} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#111111]">{k.name}</p>
                              <p className="truncate text-xs text-[#6b6b6b]">
                                {k.subtitle}{k.location ? ` · ${k.location}` : ''}
                              </p>
                            </div>
                          </div>
                          <LiveDot tone="flame" pulse={false} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Interactive Capabilities */}
        <section id="features" className="border-t border-neutral-200/80 bg-white py-14 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:gap-12 sm:px-8 lg:grid-cols-[360px_1fr] lg:gap-16">
            <div className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
              <div>
                <h2 className="text-[26px] font-bold tracking-[-0.025em] text-[#111111] sm:text-3xl">
                  Everything a busy floor needs
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                  Select any capability to preview how it behaves during service.
                </p>
              </div>

              <div
                key={currentCap.key}
                className="animate-ticket-in rounded-2xl bg-[#141414] p-4 text-white sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#c1121f] text-white">
                    <CapIcon size={16} strokeWidth={1.5} />
                  </span>
                  <span className="font-mono text-xs text-neutral-400">Service module</span>
                </div>
                <p className="mt-4 text-base font-semibold text-white">{currentCap.previewTitle}</p>
                <p className="mt-1 text-xs text-neutral-400">{currentCap.previewMeta}</p>
                <p className="mt-4 break-words rounded-[10px] border border-white/10 bg-white/[0.05] px-3 py-2.5 font-mono text-xs leading-relaxed text-neutral-200">
                  {currentCap.previewLine}
                </p>
              </div>
            </div>

            <ul className="min-w-0 divide-y divide-neutral-200/80 border-t border-neutral-200/80 lg:border-t-0">
              {CAPABILITIES.map(({ key, icon: Icon, title, text }) => {
                const isSelected = activeCap === key;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveCap(key)}
                      onFocus={() => setActiveCap(key)}
                      onClick={() => setActiveCap(key)}
                      className={`flex w-full gap-3.5 rounded-xl px-3 py-4 text-left transition-colors duration-150 sm:gap-4 sm:px-4 sm:py-5 ${
                        isSelected ? 'bg-[#fafafa]' : 'hover:bg-[#fafafa]/70'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-150 ${
                          isSelected ? 'bg-[#c1121f] text-white' : 'bg-neutral-100 text-[#525252]'
                        }`}
                      >
                        <Icon size={16} strokeWidth={1.5} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-[#111111]">{title}</h3>
                        <p className="mt-1 max-w-[54ch] text-sm leading-relaxed text-[#525252]">{text}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-[20px] bg-[#141414] px-5 py-8 text-white sm:flex-row sm:items-center sm:px-10 sm:py-12">
            <div className="min-w-0 max-w-xl">
              <h2 className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl">
                Bring live QR ordering to your floor
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-300">
                Reach out on WhatsApp, Instagram, Facebook, or send a note from the contact page.
              </p>
            </div>
            <Link to="/contact" className="btn-primary btn-lg group w-full shrink-0 sm:w-auto">
              Contact us
              <ArrowRight size={16} strokeWidth={1.5} className="transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </section>
      </main>

      {/* Minimal Footer — NO brand name and NO logo */}
      <footer className="border-t border-neutral-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-center text-xs text-[#6b6b6b] sm:flex-row sm:px-8 sm:text-left">
          <p>© {new Date().getFullYear()} · {site.footerNote}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-medium">
            <a href="#about" className="transition-colors hover:text-[#111111]">About</a>
            <a href="#clients" className="transition-colors hover:text-[#111111]">Clients</a>
            <Link to="/contact" className="transition-colors hover:text-[#111111]">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
