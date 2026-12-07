import type { Config } from 'tailwindcss';
export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Manrope Variable"', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      colors: {
        cream: { 50: '#FDFBF7', 100: '#F8F4EC', 200: '#F1EADD', 300: '#E6DBC8', 400: '#D4C3A6' },
        ink: { 900: '#1C1A17', 800: '#2A2723', 700: '#3A3631', 600: '#57524A', 500: '#7A7368', 400: '#A39B8E' },
        night: { 950: '#0E0D0C', 900: '#151412', 850: '#1B1A17', 800: '#23211E', 700: '#2E2B27', 600: '#3D3934' },
        accent: { DEFAULT: '#B5652E', soft: '#E9C9A8', deep: '#8C4A1F' },
        sage: '#6F7F5E',
      },
      borderRadius: { '4xl': '2rem' },
      boxShadow: {
        soft: '0 1px 2px rgba(28,26,23,.04), 0 8px 24px -12px rgba(28,26,23,.18)',
        lift: '0 2px 6px rgba(28,26,23,.06), 0 24px 48px -24px rgba(28,26,23,.35)',
      },
    },
  },
  plugins: [],
} satisfies Config;
