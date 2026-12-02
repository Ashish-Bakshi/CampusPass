/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scanBeam: {
          '0%, 100%': { top: '10%' },
          '50%': { top: '86%' },
        },
        loadingSweep: {
          '0%': { transform: 'translateX(-60%)', width: '40%' },
          '50%': { transform: 'translateX(40%)', width: '55%' },
          '100%': { transform: 'translateX(140%)', width: '40%' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.5s infinite',
        fadeIn: 'fadeIn 0.22s ease-out both',
        scanBeam: 'scanBeam 2.2s ease-in-out infinite',
        loadingSweep: 'loadingSweep 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
