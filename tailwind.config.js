/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Todos los colores base salen de variables CSS (src/theme.js) para que el profe
        // pueda cambiar marca, tema claro/oscuro y que se aplique en vivo.
        white: 'rgb(var(--c-white) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        night: '#04070e',
        volt: {
          DEFAULT: 'rgb(var(--c-brand) / <alpha-value>)',
          300: 'rgb(var(--c-brand-300) / <alpha-value>)',
          400: 'rgb(var(--c-brand-400) / <alpha-value>)',
          500: 'rgb(var(--c-brand-500) / <alpha-value>)',
          600: 'rgb(var(--c-brand-600) / <alpha-value>)',
          glow: 'rgb(var(--c-brand) / <alpha-value>)',
          neon: 'rgb(var(--c-brand) / <alpha-value>)'
        },
        cyber: {
          DEFAULT: 'rgb(var(--c-accent) / <alpha-value>)',
          400: 'rgb(var(--c-accent-400) / <alpha-value>)',
          500: 'rgb(var(--c-accent-500) / <alpha-value>)',
          glow: 'rgb(var(--c-accent) / <alpha-value>)'
        },
        obsidian: {
          DEFAULT: 'rgb(var(--c-bg) / <alpha-value>)',
          card: 'rgb(var(--c-card) / <alpha-value>)',
          surface: 'rgb(var(--c-surface) / <alpha-value>)',
          border: 'rgb(var(--c-line) / <alpha-value>)'
        },
        dark: {
          800: 'rgb(var(--c-raised) / <alpha-value>)',
          850: 'rgb(var(--c-surface) / <alpha-value>)',
          900: 'rgb(var(--c-card) / <alpha-value>)',
          950: 'rgb(var(--c-bg) / <alpha-value>)',
        },
        slate: {
          50: 'rgb(var(--slate-50) / <alpha-value>)',
          100: 'rgb(var(--slate-100) / <alpha-value>)',
          200: 'rgb(var(--slate-200) / <alpha-value>)',
          300: 'rgb(var(--slate-300) / <alpha-value>)',
          400: 'rgb(var(--slate-400) / <alpha-value>)',
          500: 'rgb(var(--slate-500) / <alpha-value>)',
          600: 'rgb(var(--slate-600) / <alpha-value>)',
          700: 'rgb(var(--slate-700) / <alpha-value>)',
          800: 'rgb(var(--slate-800) / <alpha-value>)',
          900: 'rgb(var(--slate-900) / <alpha-value>)',
          950: 'rgb(var(--slate-950) / <alpha-value>)'
        }
      },
      borderRadius: {
        lg: 'calc(0.5rem * var(--radius-scale, 1))',
        xl: 'calc(0.75rem * var(--radius-scale, 1))',
        '2xl': 'calc(1rem * var(--radius-scale, 1))',
        '3xl': 'calc(1.5rem * var(--radius-scale, 1))'
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'volt-sm': '0 0 15px rgb(var(--c-brand) / 0.25)',
        'volt-md': '0 0 25px rgb(var(--c-brand) / 0.4)',
        'volt-lg': '0 0 40px rgb(var(--c-brand) / 0.55)',
        'cyber-sm': '0 0 15px rgb(var(--c-accent) / 0.25)',
        'inner-glow': 'inset 0 0 15px rgb(var(--c-brand) / 0.1)',
      },
      animation: {
        'pulse-glow': 'pulseGlow 2.5s infinite ease-in-out',
        'float': 'float 4s infinite ease-in-out',
        'shimmer': 'shimmer 2.5s infinite linear',
        'fadeIn': 'fadeIn 0.25s ease-out',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 15px rgb(var(--c-brand) / 0.2)' },
          '50%': { boxShadow: '0 0 30px rgb(var(--c-brand) / 0.5)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        fadeIn: {
          // Solo opacidad: un transform en el contenedor rompería los modales "fixed" internos.
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        }
      }
    },
  },
  plugins: [],
}
