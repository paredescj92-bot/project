/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#080B0A',
        charcoal: '#111715',
        titanium: '#252B2A',
        emerald: {
          deep: '#064E3B',
          DEFAULT: '#16A36A',
          glow: 'rgba(22, 163, 106, 0.45)',
        },
        gold: {
          DEFAULT: '#C6A45C',
          soft: '#D9BE8C',
          dim: 'rgba(198, 164, 92, 0.35)',
        },
        ivory: '#F1F0E8',
        muted: '#9CA8A1',
      },
      fontFamily: {
        display: ['"Marcellus"', 'serif'],
        sans: ['"Outfit"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      backgroundImage: {
        'grid-technical':
          'linear-gradient(rgba(22,163,106,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(22,163,106,0.05) 1px, transparent 1px)',
      },
      boxShadow: {
        'emerald-glow': '0 0 24px rgba(22, 163, 106, 0.18), 0 0 64px rgba(22, 163, 106, 0.08)',
        'gold-glow': '0 0 20px rgba(198, 164, 92, 0.15)',
        card: '0 1px 0 rgba(198,164,92,0.12) inset, 0 8px 32px rgba(0,0,0,0.5)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-slow': {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.7s ease-out both',
        'pulse-slow': 'pulse-slow 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
