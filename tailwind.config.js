/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: '#141417',
          panel: '#1b1b20',
          elevated: '#23232a',
          border: '#2e2e38',
          accent: '#f59e0b',
          accentHover: '#fbbf24',
          text: '#f4f4f5',
          muted: '#a1a1aa',
        },
      },
    },
  },
  plugins: [],
};
