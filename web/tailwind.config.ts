import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#0d0d0d",
          2: "#151515",
        },
        ink: {
          DEFAULT: "#f5f2e8",
          soft: "#a8a198",
          bright: "#fcfcfc",
        },
        rule: "#8a6f1a",
        accent: {
          DEFAULT: "#f5c518",
          bright: "#ffd84d",
        },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', "monospace"],
        display: ['"Space Grotesk"', "sans-serif"],
        pixel: ['"VT323"', "monospace"],
      },
      fontSize: {
        "2xs": ["10px", { lineHeight: "1.4", letterSpacing: "0.1em" }],
        xs: ["11px", { lineHeight: "1.4", letterSpacing: "0.08em" }],
      },
      spacing: {
        // Background-grid cell multiples — section padding using these keeps
        // content edges and section boundaries on grid lines at any viewport.
        gutter: "calc(100vw / 40)",
        "gutter-2": "calc(100vw / 20)",
        // gutter-3 is used for page-top padding (pt-gutter-3) on every subpage.
        // The max() floor of 96px ensures content clears the navbar at every
        // viewport — 64px mobile nav, 80px floor on desktop, with ~16px buffer.
        "gutter-3": "max(96px, calc(3 * 100vw / 40))",
        "gutter-4": "calc(4 * 100vw / 40)",
        "gutter-5": "calc(5 * 100vw / 40)",
      },
      animation: {
        pulse: "pulse 2s ease-in-out infinite",
      },
      keyframes: {
        pulse: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
