import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#f4f1e9",
        "paper-deep": "#e9e4d9",
        surface: "#fffefb",
        ink: "#1d2b26",
        "ink-soft": "#4b5953",
        muted: "#89928c",
        line: "rgba(34, 55, 45, 0.09)",
        brand: {
          DEFAULT: "#1f6b5a",
          deep: "#123f36",
          soft: "#e4f0eb",
        },
        accent: {
          DEFAULT: "#f28c5b",
          deep: "#d76e3d",
          soft: "#fce8dc",
        },
        danger: {
          DEFAULT: "#b84a36",
          soft: "#fbeae5",
        },
        gold: {
          DEFAULT: "#d7a43d",
          soft: "#f8efd9",
        },
      },
      boxShadow: {
        card: "0 8px 24px rgba(31, 63, 54, 0.06)",
        lift: "0 16px 40px rgba(16, 57, 46, 0.16)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      fontFamily: {
        display: [
          "Noto Serif SC",
          "Noto Serif CJK SC",
          "Source Han Serif SC",
          "Songti SC",
          "STSong",
          "SimSun",
          "serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
