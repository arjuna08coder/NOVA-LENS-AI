/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0F172A',
        surface: '#FFFFFF',
        paper: '#F8FAFC',
        brand: {
          DEFAULT: '#0F4C81',
          dark: '#0A355A',
          light: '#E0F2FE',
        },
        safe: '#166534',
        caution: '#9A3412',
        danger: '#991B1B',
      },
    },
  },
  plugins: [],
}
