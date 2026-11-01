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
          orange: '#F26422',
          'orange-dark': '#D4551B',
          blue: '#152C3D',
          'blue-dark': '#0E1E2A',
          yellow: '#F4B41A',
          'yellow-dark': '#D49A12',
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
