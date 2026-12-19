/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: '#1B3B2B', deep: '#12291E', soft: '#2E5A43' },
        sand: { DEFAULT: '#F5F2EB', deep: '#EDE7DB' },
        sage: { DEFAULT: '#7A9A82', light: '#B9CDBB' },
        terracotta: { DEFAULT: '#C85A32', soft: '#F3E0D5' },
        gold: { DEFAULT: '#D4A359', soft: '#F5E9D2' },
        ink: '#2A2622',
        muted: '#8A8177',
      },
      fontFamily: {
        serif: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        xl: '1rem',
      },
    },
  },
  plugins: [],
};
