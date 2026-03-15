/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // AlumniCircle: dark bg + warm orange accent
        dark: {
          DEFAULT: '#1A1A2E',
          light: '#252542',
          card: '#1E1E36',
        },
        accent: {
          DEFAULT: '#FF9900',
          hover: '#E68A00',
          light: '#FFB84D',
          glow: 'rgba(255, 153, 0, 0.4)',
        },
        tag: '#4D3C28',
        // Primary = warm orange (replaces indigo site-wide)
        primary: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#FF9900',
          600: '#E68A00',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
        custom: {
          cream: '#1A1A2E',
          pale: '#FFB84D',
          navy: '#E68A00',
        },
        brand: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#FF9900',
          600: '#E68A00',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
      },
      boxShadow: {
        'accent': '0 0 20px rgba(255, 153, 0, 0.3)',
        'accent-lg': '0 0 30px rgba(255, 153, 0, 0.4)',
      },
    },
  },
  plugins: [],
};
