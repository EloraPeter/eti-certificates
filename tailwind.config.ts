import type { Config } from "tailwindcss";

// Brand tokens match ETI-cohort's tailwind.config.ts exactly, so
// certificates and the marketing/portal site are visually
// consistent even though the two are separate codebases.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#020617",
          900: "#0F172A",
          800: "#16213A",
          700: "#1E293B",
          600: "#334155",
        },
        signal: { 400: "#3B82F6", 500: "#1D4ED8", 600: "#1E40AF" },
        sky: { 400: "#38BDF8", 500: "#0EA5E9" },
        gold: { 400: "#FBBF24", 500: "#F59E0B", 600: "#D97706" },
        paper: { 50: "#F8FAFC", 100: "#FFFFFF", 200: "#E2E8F0" },
        success: "#22C55E",
        warning: "#F97316",
        error: "#EF4444",
        mist: "#94A3B8",
        brand: {
          royal: "#1D4ED8",
          gold: "#F59E0B",
          sky: "#38BDF8",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
        sora: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: { xl2: "1.25rem", hero: "2rem" },
      boxShadow: {
        sm: "0 2px 8px rgba(15,23,42,.06)",
        md: "0 10px 30px rgba(15,23,42,.08)",
        lg: "0 25px 60px rgba(15,23,42,.12)",
      },
    },
  },
  plugins: [],
};

export default config;
