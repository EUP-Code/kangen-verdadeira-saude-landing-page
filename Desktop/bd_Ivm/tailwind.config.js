/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './lib/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        ivm: {
          orange: '#F36B21',
          'orange-dark': '#D45A16',
          blue: '#1B3A5C',
          'blue-dark': '#122843',
          yellow: '#F5C518',
          'yellow-dark': '#D4A90F',
          gray: '#F5F7FA',
        },
      },
      boxShadow: {
        card: '0 8px 24px rgba(27, 58, 92, 0.08)',
        drawer: '-12px 0 40px rgba(18, 40, 67, 0.18)',
      },
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
