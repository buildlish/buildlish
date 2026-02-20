import type { Config } from 'tailwindcss'

export default {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: 'hsl(0, 0%, 100%)',
        foreground: 'hsl(30, 6%, 10%)',
        card: {
          DEFAULT: 'hsl(0, 0%, 100%)',
          foreground: 'hsl(30, 6%, 10%)',
        },
        popover: {
          DEFAULT: 'hsl(0, 0%, 100%)',
          foreground: 'hsl(30, 6%, 10%)',
        },
        primary: {
          DEFAULT: 'hsl(221.2, 83.2%, 53.3%)',
          foreground: 'hsl(0, 0%, 100%)',
        },
        secondary: {
          DEFAULT: 'hsl(30, 5%, 96%)',
          foreground: 'hsl(30, 6%, 10%)',
        },
        muted: {
          DEFAULT: 'hsl(30, 5%, 96%)',
          foreground: 'hsl(30, 3%, 46%)',
        },
        accent: {
          DEFAULT: 'hsl(30, 5%, 96%)',
          foreground: 'hsl(30, 6%, 10%)',
        },
        destructive: {
          DEFAULT: 'hsl(0, 84.2%, 60.2%)',
          foreground: 'hsl(0, 0%, 100%)',
        },
        border: 'hsl(30, 6%, 90%)',
        input: 'hsl(30, 6%, 90%)',
        ring: 'hsl(221.2, 83.2%, 53.3%)',
      },
      borderRadius: {
        lg: 14,
        md: 12,
        sm: 10,
      },
    },
  },
  plugins: [],
} satisfies Config
