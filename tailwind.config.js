import defaultTheme from 'tailwindcss/defaultTheme';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', ...defaultTheme.fontFamily.sans],
      },
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce5f3',
          200: '#bfcde8',
          300: '#93abd7',
          400: '#6083c1',
          500: '#3e63a9',
          600: '#2d4e8e',
          700: '#243f74',
          800: '#1c315d',
          900: '#14244a',
          950: '#0b1631',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 12px 32px -12px rgba(16, 36, 74, 0.12)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 220ms ease-out',
        'slide-in': 'slide-in 220ms ease-out',
      },
    },
  },
  plugins: [],
};
