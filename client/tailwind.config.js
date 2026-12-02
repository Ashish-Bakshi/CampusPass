/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        fadeSlideUp: {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(0.985)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        scanBeam: {
          '0%, 100%': { top: '10%' },
          '50%': { top: '86%' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) translateX(0px)' },
          '50%': { transform: 'translateY(-10px) translateX(6px)' },
        },
        loadingSweep: {
          '0%': { transform: 'translateX(-60%)', width: '40%' },
          '50%': { transform: 'translateX(40%)', width: '55%' },
          '100%': { transform: 'translateX(140%)', width: '40%' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        fadeSlideUp: 'fadeSlideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both',
        popIn: 'popIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) both',
        scanBeam: 'scanBeam 2.2s ease-in-out infinite',
        floatSlow: 'floatSlow 7s ease-in-out infinite',
        loadingSweep: 'loadingSweep 1.3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
