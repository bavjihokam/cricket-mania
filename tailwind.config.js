/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./lib/**/*.{js,jsx}",
    "./hooks/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#00B86B",
          primaryDark: "#009656",
          primaryLight: "#E6F8F0",
          secondary: "#071B2D",
          navy: "#0B243B",
          darkBg: "#071321",
          bg: "#F4F6F8",
          warning: "#FFB020",
          danger: "#E5484D",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 2px 12px rgba(7, 27, 45, 0.06)",
        cardHover: "0 10px 28px rgba(7, 27, 45, 0.12)",
        glow: "0 0 24px rgba(0, 184, 107, 0.28)",
      },
      keyframes: {
        pulseDot: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.45", transform: "scale(1.25)" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        pulseDot: "pulseDot 1.6s ease-in-out infinite",
        slideUp: "slideUp 0.25s ease-out forwards",
      },
    },
  },
  plugins: [],
};
