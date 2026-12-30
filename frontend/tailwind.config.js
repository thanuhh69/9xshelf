/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: '#FFFDF8',
          warm: '#FFFDF8',
          soft: '#FAF7F0',
        },
        sky: {
          light: '#EEF4FF',
          tint: '#E4EEFF',
        },
        tint: {
          peach: '#FFEFE5',
          mint: '#E8F7F0',
          lavender: '#F1EDFF',
        },
        ink: {
          DEFAULT: '#1F2A44',
          navy: '#1F2A44',
          slate: '#5B6578',
        },
        honey: {
          DEFAULT: '#F2B84B',
          hover: '#E5A938',
          soft: '#FEF5E3',
        },
        brandblue: {
          DEFAULT: '#3457C9',
          hover: '#2947AC',
          soft: '#EEF4FF',
        },
        hairline: '#E6E8EF',
        // Semantic shadcn tokens mapped to Warm Ivory light theme
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(31, 42, 68, 0.10), 0 1px 3px rgba(31, 42, 68, 0.05)',
        'card-hover': '0 22px 44px -16px rgba(31, 42, 68, 0.16), 0 4px 10px rgba(31, 42, 68, 0.06)',
        'honey-glow': '0 10px 24px -8px rgba(242, 184, 75, 0.55)',
        sheet: '0 -14px 40px -12px rgba(31, 42, 68, 0.18)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
