import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // ParkFlow Pro Design System tokens
        "on-secondary": "#ffffff",
        "inverse-primary": "#c3c0ff",
        "on-primary-fixed-variant": "#3323cc",
        "on-tertiary": "#ffffff",
        "on-error": "#ffffff",
        "on-primary": "#ffffff",
        "surface-container": "#e5eeff",
        primary: "#3525cd",
        "secondary-fixed-dim": "#bec6e0",
        "on-tertiary-fixed": "#351000",
        "tertiary-fixed-dim": "#ffb695",
        "secondary-fixed": "#dae2fd",
        "surface-tint": "#4d44e3",
        "on-primary-container": "#dad7ff",
        "on-background": "#0b1c30",
        "surface-variant": "#d3e4fe",
        "on-error-container": "#93000a",
        outline: "#777587",
        "secondary-container": "#dae2fd",
        "surface-container-high": "#dce9ff",
        background: "#f8f9ff",
        surface: "#f8f9ff",
        "primary-fixed-dim": "#c3c0ff",
        "surface-container-low": "#eff4ff",
        "surface-dim": "#cbdbf5",
        "on-surface": "#0b1c30",
        "inverse-surface": "#213145",
        "inverse-on-surface": "#eaf1ff",
        "on-secondary-container": "#5c647a",
        secondary: "#565e74",
        "tertiary-container": "#a44100",
        "tertiary-fixed": "#ffdbcc",
        "primary-container": "#4f46e5",
        "on-secondary-fixed": "#131b2e",
        "outline-variant": "#c7c4d8",
        error: "#ba1a1a",
        "error-container": "#ffdad6",
        "on-secondary-fixed-variant": "#3f465c",
        "on-surface-variant": "#464555",
        "on-tertiary-fixed-variant": "#7b2f00",
        "on-tertiary-container": "#ffd2be",
        "surface-bright": "#f8f9ff",
        tertiary: "#7e3000",
        "surface-container-highest": "#d3e4fe",
        "on-primary-fixed": "#0f0069",
        "surface-container-lowest": "#ffffff",
        "primary-fixed": "#e2dfff",
        "inverse-primary-container": "#c3c0ff",
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        sm: "0.25rem",
        md: "0.5rem",
        lg: "0.5rem",
        xl: "0.75rem",
        "2xl": "1rem",
        full: "9999px",
      },
      spacing: {
        container_max_width: "1440px",
        gutter: "24px",
        base: "8px",
        "stack-lg": "24px",
        "stack-md": "16px",
        "stack-sm": "8px",
        sidebar_width: "260px",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },
      fontSize: {
        "display-lg": [
          "36px",
          {
            lineHeight: "44px",
            letterSpacing: "-0.02em",
            fontWeight: "700",
          },
        ],
        "display-md": [
          "30px",
          {
            lineHeight: "38px",
            letterSpacing: "-0.02em",
            fontWeight: "700",
          },
        ],
        "headline-sm": [
          "20px",
          {
            lineHeight: "28px",
            letterSpacing: "-0.01em",
            fontWeight: "600",
          },
        ],
        "body-md": [
          "16px",
          {
            lineHeight: "24px",
            letterSpacing: "0em",
            fontWeight: "400",
          },
        ],
        "body-sm": [
          "14px",
          {
            lineHeight: "20px",
            letterSpacing: "0em",
            fontWeight: "400",
          },
        ],
        "label-md": [
          "14px",
          {
            lineHeight: "20px",
            letterSpacing: "0.01em",
            fontWeight: "600",
          },
        ],
        "label-xs": [
          "12px",
          {
            lineHeight: "16px",
            letterSpacing: "0.02em",
            fontWeight: "500",
          },
        ],
      },
      boxShadow: {
        sm: "0 1px 3px 0 rgba(0,0,0,0.04), 0 1px 2px -1px rgba(0,0,0,0.04)",
        md: "0 4px 12px 0 rgba(0,0,0,0.08)",
        lg: "0 8px 24px 0 rgba(0,0,0,0.12)",
        xl: "0 16px 40px 0 rgba(0,0,0,0.16)",
      },
    },
  },
  plugins: [],
};

export default config;
