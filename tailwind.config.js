/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['11px', { lineHeight: '1.4' }],
      },
      colors: {
        dark: {
          950: '#090d16',
          900: '#0f172a',
          800: '#111726',
          700: '#182033',
          600: '#1e293b',
        },
      },
      maxWidth: {
        '8xl': '96rem',
      },
    },
  },
  plugins: [],
}
