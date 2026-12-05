// tailwind.config.ts
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["Cinzel", "serif"],
        body: ["Crimson Pro", "serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      colors: {
        gold: {
          DEFAULT: "#d4a83a",
          light: "#f59e0b",
        },
      },
      animation: {
        "roll-in": "roll-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
        "fade-up": "fade-up 0.3s ease forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
