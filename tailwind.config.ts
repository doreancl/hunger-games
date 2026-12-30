import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'var(--theme-font-sans)',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif'
        ]
      },
      colors: {
        border: 'var(--border)',
        input: 'var(--border)',
        ring: 'var(--accent)',
        // color-mix keeps opacity modifiers such as `bg-destructive/10` working with a CSS variable.
        destructive:
          'color-mix(in srgb, var(--destructive) calc(<alpha-value> * 100%), transparent)',
        background: 'var(--bg)',
        foreground: 'var(--ink)',
        primary: {
          DEFAULT: 'var(--cta-a)',
          foreground: 'var(--cta-ink)'
        },
        secondary: {
          DEFAULT: 'var(--panel-strong)',
          foreground: 'var(--ink)'
        },
        card: {
          DEFAULT: 'var(--panel)',
          foreground: 'var(--ink)'
        },
        popover: {
          DEFAULT: 'var(--popover)',
          foreground: 'var(--popover-foreground)'
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--cta-ink)'
        },
        muted: {
          DEFAULT: 'var(--panel-strong)',
          foreground: 'var(--muted)'
        }
      }
    }
  },
  plugins: []
};

export default config;
