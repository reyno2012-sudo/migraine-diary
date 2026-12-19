import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          outer: 'var(--bg-outer)',
          base: 'var(--bg-base)',
          elevated: 'var(--bg-elevated)',
          card: 'var(--bg-card)',
          subtle: 'var(--bg-subtle)',
          well: 'var(--bg-well)',
          header: 'var(--bg-header)',
          navpill: 'var(--bg-navpill)',
        },
        ink: {
          primary: 'var(--ink-primary)',
          secondary: 'var(--ink-secondary)',
          muted: 'var(--ink-muted)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          ink: 'var(--accent-ink)',
          soft: 'var(--accent-soft)',
          border: 'var(--accent-border)',
        },
        cta: {
          DEFAULT: 'var(--cta-bg)',
          ink: 'var(--cta-ink)',
        },
        olive: {
          DEFAULT: 'var(--olive-pill)',
          ink: 'var(--olive-ink)',
        },
        coral: {
          bg: 'var(--coral-bg)',
          ink: 'var(--coral-ink)',
          border: 'var(--coral-border)',
        },
        sage: {
          bg: 'var(--sage-bg)',
          ink: 'var(--sage-ink)',
          border: 'var(--sage-border)',
        },
        borderc: {
          DEFAULT: 'var(--border-color)',
          strong: 'var(--border-strong)',
        },
      },
      borderRadius: {
        '2xl': '1.1rem',
        '3xl': '1.5rem',
        '4xl': '1.85rem',
      },
      boxShadow: {
        shell: 'var(--shadow-shell)',
        card: 'var(--shadow-card)',
        glow: '0 6px 20px -6px var(--accent-glow)',
      },
    },
  },
  plugins: [],
};

export default config;
