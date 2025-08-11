import type { Config } from 'tailwindcss'

export default {
  darkMode: 'class',
  content: ['index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'Noto Sans']
      },
      boxShadow: {
        glass: '0 10px 30px rgba(2, 6, 23, 0.25)',
      }
    },
  },
  plugins: [],
} satisfies Config
