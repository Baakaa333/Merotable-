/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      colors: {
        cream: '#fffaf0',
      },
      keyframes: {
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'slide-left': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        pop: { '0%': { transform: 'scale(.9)', opacity: 0 }, '100%': { transform: 'scale(1)', opacity: 1 } },
        ring: { '0%,100%': { transform: 'rotate(0)' }, '25%': { transform: 'rotate(12deg)' }, '75%': { transform: 'rotate(-12deg)' } },
      },
      animation: {
        'slide-up': 'slide-up .25s ease-out',
        'slide-left': 'slide-left .25s ease-out',
        'fade-in': 'fade-in .2s ease-out',
        pop: 'pop .2s ease-out',
        ring: 'ring .6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
