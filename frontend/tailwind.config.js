/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // --- Giggles Mail platform (airmail) ---
        airmail: { paper: '#E9EEF6', sheet: '#F7F9FC', line: '#C9D3E3' },
        ink: { DEFAULT: '#14213D', soft: '#3B4A6B', faint: '#6B7A99' },
        stamp: { DEFAULT: '#C8102E', dark: '#A00D25', tint: '#FBE3E7' },
        post: { DEFAULT: '#1F3FA0', tint: '#DCE4F7' },
        seal: '#E0A526',
        // --- Velvet Rose ---
        cream: { DEFAULT: '#f5ead6', light: '#faf4e8' },
        parchment: '#efe0c6',
        gold: { DEFAULT: '#c9a84c', light: '#e8d48b', dark: '#a07c2a' },
        'deep-red': '#8b1a2b',
        'wax-red': '#a02040',
        blush: '#f2d4d0',
        velvet: { DEFAULT: '#2a0a14', dark: '#1a0610' },
        // --- Confetti Parade ---
        birthday: { coral: '#FFB5A7', lavender: '#E0BBE4', pink: '#FEC8D8', cream: '#FFF8E7', text: '#4A4A4A', accent: '#FF6B6B' },
        // --- The Purrfect Question ---
        pastel: {
          pink: '#FFB6C1', hotpink: '#FF69B4', blue: '#87CEEB', lightblue: '#A8D8EA', yellow: '#FFD700',
          lightyellow: '#FFFACD', lavender: '#E6E6FA', mint: '#B5EAD7', peach: '#FFDAB9', lilac: '#DDA0DD', cream: '#FFFDD0',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'],
        hand: ['Caveat', 'cursive'],
        calligraphy: ['"Great Vibes"', 'cursive'],
        'serif-elegant': ['"Cormorant Garamond"', 'serif'],
        'serif-display': ['"Playfair Display"', 'serif'],
        'lz-serif': ['"Playfair Display"', 'serif'],
        bubblegum: ['"Bubblegum Sans"', 'cursive'],
        nunito: ['Nunito', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      animation: {
        float: 'float 10s linear infinite',
        wiggle: 'wiggle 1s ease-in-out infinite',
        sparkle: 'sparkle 1.5s ease-in-out infinite',
        'bounce-gentle': 'bounce-gentle 2s ease-in-out infinite',
        rainbow: 'rainbow-shift 3s linear infinite',
      },
      keyframes: {
        float: { '0%': { transform: 'translateY(100vh) rotate(0deg)' }, '100%': { transform: 'translateY(-100px) rotate(360deg)' } },
        wiggle: { '0%, 100%': { transform: 'rotate(-3deg)' }, '50%': { transform: 'rotate(3deg)' } },
        sparkle: { '0%, 100%': { transform: 'scale(0)', opacity: '0' }, '50%': { transform: 'scale(1)', opacity: '1' } },
        'bounce-gentle': { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        'rainbow-shift': { '0%': { filter: 'hue-rotate(0deg)' }, '100%': { filter: 'hue-rotate(360deg)' } },
      },
    },
  },
  plugins: [],
};
