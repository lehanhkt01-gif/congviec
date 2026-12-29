import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#B91C1C",
          hover: "#991B1B",
          active: "#7F1D1D",
          soft: "#FEF2F2",
        },
        surface: {
          warm: "#FAF9F6",
          card: "#FFFFFF",
          muted: "#F3F2EE",
        },
      },
    },
  },
  plugins: [],
};

export default config;
