/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/tailwind.config.js
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Tailwind CSS design system tokens and theme configuration
 * WHY: Enforces the exact Linear/Vercel/Stripe-inspired aesthetic:
 *      #FAFAF9 bg, #FFFFFF surface, #4F46E5 primary indigo, #059669 emerald,
 *      #2563EB blue, #E11D48 rose, with Inter and JetBrains Mono typography.
 * USED BY: Tailwind CSS build process, all UI styling
 * ═══════════════════════════════════════════════════════════════════
 */

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#FAFAF9",
        surface: "#FFFFFF",
        primary: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
        },
        emerald: {
          DEFAULT: "#059669",
          50: "#ECFDF5",
          500: "#10B981",
          600: "#059669",
        },
        brandBlue: {
          DEFAULT: "#2563EB",
          50: "#EFF6FF",
          500: "#3B82F6",
          600: "#2563EB",
        },
        rose: {
          DEFAULT: "#E11D48",
          50: "#FFF1F2",
          500: "#F43F5E",
          600: "#E11D48",
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
        'card': '0 4px 6px -1px rgba(0, 0, 0, 0.04), 0 2px 4px -2px rgba(0, 0, 0, 0.04)',
        'premium': '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.04)',
        'modal': '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
      },
    },
  },
  plugins: [],
}
