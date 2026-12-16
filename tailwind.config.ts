import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          hover: "hsl(var(--primary-hover))",
        },
        gold: {
          DEFAULT: "hsl(var(--gold))",
          foreground: "hsl(var(--gold-foreground))",
          hover: "hsl(var(--gold-hover))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
          "foreground-2": "hsl(var(--muted-foreground-2))",
          "foreground-3": "hsl(var(--muted-foreground-3))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          hover: "hsl(var(--accent-hover))",
          soft: "hsl(var(--accent-soft))",
          faded: "hsl(var(--accent-faded))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        surface: {
          1: "hsl(var(--surface-1))",
          2: "hsl(var(--surface-2))",
          3: "hsl(var(--surface-3))",
        },
        kanban: "hsl(var(--kanban-bg))",
        "neutral-soft": "hsl(var(--neutral-soft))",
        "bar-track": "hsl(var(--bar-track))",
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
          soft: "hsl(var(--success-soft))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          soft: "hsl(var(--warning-soft))",
          border: "hsl(var(--warning-border))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
          soft: "hsl(var(--info-soft))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-bg))",
          badge: "hsl(var(--sidebar-badge))",
        },
        avatar: "hsl(var(--avatar))",
        /* HBS v2 (nomes antigos), agora apontando para a identidade visual nova. */
        navy: { DEFAULT: "hsl(var(--navy-950) / <alpha-value>)", 2: "hsl(var(--navy-800) / <alpha-value>)" },
        blue: { DEFAULT: "hsl(var(--action) / <alpha-value>)", hover: "hsl(var(--action-hover) / <alpha-value>)" },
        menu: { text: "hsl(var(--menu-text) / <alpha-value>)", muted: "hsl(var(--text-on-dark-3) / <alpha-value>)" },
        divider: "hsl(var(--divider) / <alpha-value>)",
        tone: {
          /* "blue" (em andamento, a vencer) passa a usar o tom neutro, como o guia define. */
          "blue-bg": "hsl(var(--neutral-bg) / <alpha-value>)", "blue-fg": "hsl(var(--neutral) / <alpha-value>)",
          "green-bg": "hsl(var(--ok-bg) / <alpha-value>)", "green-fg": "hsl(var(--ok) / <alpha-value>)",
          "yellow-bg": "hsl(var(--warn-bg) / <alpha-value>)", "yellow-fg": "hsl(var(--warn) / <alpha-value>)",
          "red-bg": "hsl(var(--late-bg) / <alpha-value>)", "red-fg": "hsl(var(--late) / <alpha-value>)",
          "gray-bg": "hsl(var(--neutral-bg) / <alpha-value>)", "gray-fg": "hsl(var(--neutral) / <alpha-value>)",
        },
        /* Identidade visual (docs/design/identidade). */
        brand: { DEFAULT: "hsl(var(--brand) / <alpha-value>)", ink: "hsl(var(--brand-ink) / <alpha-value>)" },
        action: { DEFAULT: "hsl(var(--action) / <alpha-value>)", hover: "hsl(var(--action-hover) / <alpha-value>)", foreground: "hsl(var(--on-action) / <alpha-value>)" },
        "navy-950": "hsl(var(--navy-950) / <alpha-value>)", "navy-900": "hsl(var(--navy-900) / <alpha-value>)", "navy-800": "hsl(var(--navy-800) / <alpha-value>)", "navy-line": "hsl(var(--navy-line) / <alpha-value>)",
        "bg-header": "hsl(var(--bg-header) / <alpha-value>)", "input-border": "hsl(var(--input-border) / <alpha-value>)", "grid-light": "hsl(var(--grid-light) / <alpha-value>)",
        "text-2": "hsl(var(--text-2) / <alpha-value>)", "on-dark": { DEFAULT: "hsl(var(--text-on-dark) / <alpha-value>)", 2: "hsl(var(--text-on-dark-2) / <alpha-value>)", 3: "hsl(var(--text-on-dark-3) / <alpha-value>)" },
        ok: { DEFAULT: "hsl(var(--ok) / <alpha-value>)", bg: "hsl(var(--ok-bg) / <alpha-value>)" },
        warn: { DEFAULT: "hsl(var(--warn) / <alpha-value>)", bg: "hsl(var(--warn-bg) / <alpha-value>)", bar: "hsl(var(--warn-bar) / <alpha-value>)" },
        late: { DEFAULT: "hsl(var(--late) / <alpha-value>)", bg: "hsl(var(--late-bg) / <alpha-value>)", "on-dark": "hsl(var(--late-on-dark) / <alpha-value>)" },
        "papel-tinta": "hsl(var(--papel-tinta) / <alpha-value>)",
        neutral: { DEFAULT: "hsl(var(--neutral) / <alpha-value>)", bg: "hsl(var(--neutral-bg) / <alpha-value>)" },
      },
      borderColor: {
        2: "hsl(var(--border-2))",
        3: "hsl(var(--border-3))",
        hover: "hsl(var(--border-hover))",
        dash: "hsl(var(--border-dash))",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["'Plus Jakarta Sans'", "Inter", "system-ui", "sans-serif"],
        heading: ["'Plus Jakarta Sans'", "Inter", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
