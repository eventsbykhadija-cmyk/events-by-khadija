/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: '#FFFBF5',
        beige: '#F3E9DA',
        ink: '#43352C',
        champagne: {
          50: '#FBF6EC',
          100: '#F5EAD3',
          200: '#EAD9B0',
          300: '#DCC088',
          400: '#CBA45F',
          500: '#B98F3E',
          600: '#93702B',
          700: '#7A5A1F',
          900: '#4A3510',
          DEFAULT: '#B98F3E',
        },
        rosegold: {
          50: '#FBF1F2',
          100: '#F6DEE1',
          200: '#EFC3CB',
          300: '#E3A6B2',
          400: '#CE7E8C',
          500: '#B76E79',
          600: '#A65A66',
          700: '#8C4A55',
          DEFAULT: '#B76E79',
        },
        blush: {
          light: '#FBEFF1',
          DEFAULT: '#F3D4DA',
          deep: '#E3A6B2',
        },
        sage: {
          50: '#F4F7F0',
          100: '#E6EDDD',
          200: '#D3DFC4',
          300: '#B3C4A3',
          500: '#8FA382',
          600: '#71855F',
          700: '#5C6D4E',
          DEFAULT: '#8FA382',
        },
        primary: {
          50: '#FBF6EC',
          100: '#F5EAD3',
          200: '#EAD9B0',
          300: '#DCC088',
          400: '#CBA45F',
          500: '#B98F3E',
          600: '#93702B',
          700: '#7A5A1F',
          900: '#4A3510',
        },
        accent: {
          400: '#CE7E8C',
          500: '#B76E79',
          600: '#A65A66',
          700: '#8C4A55',
        },
        secondary: {
          500: '#8FA382',
          600: '#71855F',
          700: '#5C6D4E',
        },
      },
      fontFamily: {
        sans: ['Jost', 'system-ui', 'sans-serif'],
        playfair: ['"Playfair Display"', 'serif'],
        display: ['"Playfair Display"', 'serif'],
        script: ['"Great Vibes"', 'cursive'],
      },
      boxShadow: {
        gold: '0 10px 30px -12px rgba(185, 143, 62, 0.45)',
        soft: '0 10px 40px -18px rgba(67, 53, 44, 0.25)',
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'slide-in-left': 'slideInLeft 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        'page-in': 'pageIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'logo-in': 'logoIn 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        'float': 'floatY 7s ease-in-out infinite',
        'ken-burns': 'kenBurns 16s ease-out both',
        'shimmer': 'shimmer 1.6s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideInLeft: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        pageIn: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        logoIn: {
          '0%': { opacity: '0', transform: 'translateY(10px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        floatY: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        kenBurns: {
          '0%': { transform: 'scale(1.12)' },
          '100%': { transform: 'scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
    },
  },
  plugins: [],
}
