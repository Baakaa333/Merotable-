/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        raised: 'var(--bg-raised)',
        ink: {
          DEFAULT: 'var(--ink-primary)',
          secondary: 'var(--ink-secondary)',
          muted: 'var(--ink-muted)',
        },
        crimson: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
        },
      },
      keyframes: {
        'slide-up': {
          from: { transform: 'translateY(12px)', opacity: 0 },
          to: { transform: 'translateY(0)', opacity: 1 },
        },
        'slide-left': {
          from: { transform: 'translateX(16px)', opacity: 0 },
          to: { transform: 'translateX(0)', opacity: 1 },
        },
        'fade-in': {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
        pop: {
          from: { transform: 'scale(0.98) translateY(4px)', opacity: 0 },
          to: { transform: 'scale(1) translateY(0)', opacity: 1 },
        },
        'copy-in': {
          from: { opacity: 0, transform: 'translateY(14px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        'ticket-in': {
          from: { opacity: 0, transform: 'translateY(-6px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        'signal-flow': {
          '0%': { transform: 'translateX(-100%)', opacity: 0 },
          '25%': { opacity: 1 },
          '75%': { opacity: 1 },
          '100%': { transform: 'translateX(260%)', opacity: 0 },
        },
        'live-ping': {
          '0%': { transform: 'scale(1)', opacity: 0.7 },
          '75%, 100%': { transform: 'scale(2.2)', opacity: 0 },
        },
      },
      animation: {
        'slide-up': 'slide-up 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-left': 'slide-left 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fade-in 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        pop: 'pop 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        'copy-in': 'copy-in 480ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'ticket-in': 'ticket-in 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'signal-flow': 'signal-flow 700ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'live-ping': 'live-ping 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite',
      },
    },
  },
  plugins: [],
};
