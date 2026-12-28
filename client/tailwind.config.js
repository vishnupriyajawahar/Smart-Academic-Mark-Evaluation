import animate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: {
        '2xl': '1440px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        /* Unified CampusMarks Purple / Violet / Lavender Palette */
        lavender: {
          50: '#F8F6FE',
          100: '#F0EBFE',
          200: '#E2D8FD',
          300: '#CBB8FC',
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
        },
        /* Soft Blue-Violet Accent (remapped from legacy erpblue for 100% theme consistency) */
        erpblue: {
          50: '#F3F2FF',
          100: '#E6E4FF',
          200: '#CECAFF',
          300: '#ABA3FB',
          400: '#8478F5',
          500: '#6366F1',
          600: '#5B4CE6',
          700: '#4F46E5',
          800: '#4338CA',
          900: '#3730A3',
        },
        navy: {
          700: '#353152',
          800: '#262340',
          900: '#1B1830',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        soft: '0 6px 24px -6px rgba(91, 33, 182, 0.12), 0 2px 8px -2px rgba(30, 27, 58, 0.04)',
        card: '0 4px 18px -4px rgba(109, 40, 217, 0.08), 0 1px 4px -1px rgba(30, 27, 58, 0.03)',
        button: '0 6px 16px -4px rgba(109, 40, 217, 0.35)',
      },
    },
  },
  plugins: [animate],
};
