import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0A0A0C",
        foreground: "#ECECED",
        card: "#131316",
        border: "#232329",
        primary: {
          DEFAULT: "#7C3AED", // Violet-600
          hover: "#6D28D9",
        },
        secondary: {
          DEFAULT: "#10B981", // Emerald-500
          hover: "#059669",
        },
      },
    },
  },
  plugins: [],
};

export default config;
