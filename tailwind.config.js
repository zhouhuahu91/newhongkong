const defaultTheme = require("tailwindcss/defaultTheme");

module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [`Poppins`, ...defaultTheme.fontFamily.sans],
      },
      colors: {
        fb: "#3b5998",
        main: "#e76f51",
        cream: "#fdf6ec",
      },
      keyframes: {
        // Slow sway for the logo in the home page background.
        sway: {
          "0%": { transform: "rotate(-14deg) translateY(0)" },
          "100%": { transform: "rotate(-8deg) translateY(-1.5%)" },
        },
        // Entrance animation for the home page content.
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        sway: "sway 18s ease-in-out infinite alternate",
        "fade-up": "fade-up 900ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
      },
    },
  },
  plugins: [
    require("@tailwindcss/forms")({
      strategy: "class", // only generate classes
    }),
  ],
};
