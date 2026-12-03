/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Paper & ink — warm editorial base instead of slate/indigo
        paper: {
          DEFAULT: '#F3EEE3',
          50: '#FBF8F2',
          100: '#F3EEE3',
          200: '#E8E0CF',
          300: '#D9CDB5',
        },
        ink: {
          DEFAULT: '#17150F',
          900: '#17150F',
          700: '#3A362C',
          500: '#6B6557',
          400: '#8F887A',
          300: '#B5AE9F',
        },
        // Signal colour (transit-sign vermilion)
        signal: {
          DEFAULT: '#E5482A',
          dark: '#C2361C',
          soft: '#F9D9CF',
        },
        // Transit "lines" for participants
        line: {
          red: '#E5482A',
          blue: '#2B48D8',
          yellow: '#E9A90C',
          green: '#1C7F55',
          plum: '#8A3A86',
          teal: '#11849A',
        },
        mint: {
          DEFAULT: '#1C7F55',
          soft: '#D5EBDD',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'sans-serif'],
        body: ['"Instrument Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        hard: '4px 4px 0 0 #17150F',
        'hard-sm': '2px 2px 0 0 #17150F',
        'hard-lg': '8px 8px 0 0 #17150F',
        float: '0 18px 40px -18px rgba(23, 21, 15, 0.45)',
      },
      borderRadius: {
        DEFAULT: '6px',
      },
    },
  },
  plugins: [],
}
