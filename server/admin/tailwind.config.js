/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          light: '#3B82F6',
          dark: '#1D4ED8',
        },
        secondary: {
          DEFAULT: '#10B981',
          light: '#34D399',
        },
        warning: '#F59E0B',
        error: '#EF4444',
        background: {
          DEFAULT: '#FFFFFF',
          secondary: '#F8FAFC',
          tertiary: '#F1F5F9',
        },
        text: {
          DEFAULT: '#1E293B',
          secondary: '#64748B',
          tertiary: '#94A3B8',
        },
        border: {
          DEFAULT: '#E2E8F0',
          light: '#F1F5F9',
        },
        booking: {
          pending: '#FEF3C7',
          'pending-accent': '#F59E0B',
          confirmed: '#DBEAFE',
          'confirmed-accent': '#2563EB',
          coaching: '#CCFBF1',
          'coaching-accent': '#14B8A6',
          recurring: '#FFF1F2',
          'recurring-accent': '#E11D48',
        },
      },
      spacing: {
        'xs': '4px',
        'sm': '8px',
        'md': '16px',
        'lg': '24px',
        'xl': '32px',
        'xxl': '48px',
      },
      borderRadius: {
        'sm': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
      },
    },
  },
  plugins: [],
}
