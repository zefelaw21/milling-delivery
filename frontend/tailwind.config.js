/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FDFBF7',
        parchment: '#F7F2E8',
        espresso: '#1C1917',
        wheat: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          400: '#F59E0B',
          500: '#D97706',
          600: '#C87D1A',
          700: '#B45309',
          800: '#92400E',
        },
        sage: {
          50: '#ECFDF5',
          600: '#1E6F5C',
          700: '#15803D',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Ethiopic"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(28, 25, 23, 0.05), 0 8px 24px -12px rgba(28, 25, 23, 0.08)',
        elevated: '0 12px 32px -12px rgba(28, 25, 23, 0.14)',
      },
    },
  },
  plugins: [],
};
