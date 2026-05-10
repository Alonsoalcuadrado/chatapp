import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        slateInk: '#17202a',
        field: '#f4f7f5',
        moss: '#5f7f63',
        clay: '#b8644a',
        amberSoft: '#f3c969'
      }
    }
  },
  plugins: []
};

export default config;
