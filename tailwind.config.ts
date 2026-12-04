import type { Config } from 'tailwindcss';

/**
 * Wird visual system: a calm, neutral Islamic palette with deep green,
 * warm parchment and restrained gold accents. No legacy product tokens.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#0F1E1A',
        surface: '#152B24',
        surfaceAlt: '#1C382F',
        primary: '#2F8F6B',
        accent: '#D8B978',
        ink: '#F6F1E7',
        muted: '#A8B8B0',
        line: '#2C4A40',
        success: '#72C79B',
        warning: '#D9AE62',
        danger: '#D9848D',
      },
      fontFamily: {
        arabic: ['IBM Plex Sans Arabic', 'Alexandria', 'system-ui', 'sans-serif'],
        body: ['IBM Plex Sans Arabic', 'Alexandria', 'system-ui', 'sans-serif'],
      },
      borderRadius: { xl: '1rem', '2xl': '1.5rem' },
      boxShadow: {
        card: '0 18px 40px -24px rgba(0,0,0,.55)',
        glow: '0 0 0 1px rgba(216,185,120,.14), 0 24px 60px -32px rgba(47,143,107,.45)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { 'fade-in': 'fade-in .18s ease-out' },
    },
  },
  plugins: [],
} satisfies Config;
