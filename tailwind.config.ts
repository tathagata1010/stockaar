import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  // A tap on a phone must not leave a button looking hovered.
  future: { hoverOnlyWhenSupported: true },
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        "bg-2": "rgb(var(--bg-2) / <alpha-value>)",
        fg: "rgb(var(--fg) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        "card-2": "rgb(var(--card-2) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        "border-strong": "rgb(var(--border-strong) / <alpha-value>)",
        hairline: "rgb(var(--hairline) / <alpha-value>)",
        "hairline-strong": "rgb(var(--hairline-strong) / <alpha-value>)",
        "surface-1": "rgb(var(--surface-1) / <alpha-value>)",
        "surface-2": "rgb(var(--surface-2) / <alpha-value>)",
        "surface-3": "rgb(var(--surface-3) / <alpha-value>)",
        "text-hi": "rgb(var(--text-hi) / <alpha-value>)",
        "text-mid": "rgb(var(--text-mid) / <alpha-value>)",
        "text-lo": "rgb(var(--text-lo) / <alpha-value>)",
        "text-muted": "rgb(var(--text-muted) / <alpha-value>)",
        brand: "rgb(var(--brand) / <alpha-value>)",
        "brand-2": "rgb(var(--brand-2) / <alpha-value>)",
        "brand-fg": "rgb(var(--brand-fg) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        warning: "rgb(var(--warning) / <alpha-value>)",
        mark: "rgb(var(--mark) / <alpha-value>)",
        d1: "rgb(var(--d-1) / <alpha-value>)",
        d2: "rgb(var(--d-2) / <alpha-value>)",
        d3: "rgb(var(--d-3) / <alpha-value>)",
        d4: "rgb(var(--d-4) / <alpha-value>)",
        violet: "rgb(var(--violet) / <alpha-value>)",
      },
      borderRadius: {
        sm: "var(--r-sm)",
        md: "var(--r-md)",
        lg: "var(--r-lg)",
        xl: "var(--r-xl)",
        "2xl": "var(--r-2xl)",
        "3xl": "var(--r-2xl)",
      },
      boxShadow: {
        soft: "var(--e-1)",
        pop: "var(--e-2)",
        ring: "0 0 0 4px rgb(var(--brand) / 0.18)",
        glow: "var(--e-4)",
        e1: "var(--e-1)",
        e2: "var(--e-2)",
        e3: "var(--e-3)",
        e4: "var(--e-4)",
      },
      // Both are a step larger on phones: app/globals.css sets the four sizes.
      fontSize: {
        mini: ["var(--fs-mini)", { lineHeight: "1rem" }],
        xs: ["var(--fs-xs)", { lineHeight: "var(--lh-xs)" }],
        sm: ["var(--fs-sm)", { lineHeight: "var(--lh-sm)" }],
      },
      fontFamily: {
        sans: ["var(--font-ext)", "var(--font-deva)", "var(--font-sans)", "system-ui", "sans-serif"],
      },
      transitionTimingFunction: {
        out: "cubic-bezier(.2, .8, .2, 1)",
      },
      transitionDuration: {
        fast: "140ms",
        base: "220ms",
        slow: "420ms",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "pulse-soft": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.5" } },
        rise: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        "fade-in": "fade-in 200ms ease-out",
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
        rise: "rise 420ms cubic-bezier(.2,.8,.2,1) both",
      },
    },
  },
  plugins: [],
} satisfies Config;
