/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/tokens.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Design System Tokens Specification
 * WHY: Centralizes visual variables (colors, typography, shadows, borders)
 *      to ensure consistent Linear/Vercel/Stripe grade UI aesthetics.
 * USED BY: Charts, motion components, custom styled elements
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Color Tokens
// ═══════════════════════════════════════════════════════════════════

export const tokens = {
  colors: {
    bg: '#FAFAF9',           // Warm modern off-white background
    surface: '#FFFFFF',      // Pure white cards & panels
    surfaceSubtle: '#F4F4F5',// Neutral zinc light background
    border: '#E4E4E7',       // Sleek neutral-200 border
    borderFocus: '#4F46E5',  // Indigo focus highlight
    textPrimary: '#18181B',  // Zinc-900 high contrast text
    textSecondary: '#71717A',// Zinc-500 secondary text
    textMuted: '#A1A1AA',    // Zinc-400 placeholder/caption text
    
    // Core semantic accents
    primary: '#4F46E5',      // Indigo-600
    primaryLight: '#EEF2FF', // Indigo-50
    emerald: '#059669',      // Emerald-600 (Good, Active, High Score)
    emeraldLight: '#ECFDF5', // Emerald-50
    blue: '#2563EB',         // Blue-600 (Info, Processing)
    blueLight: '#EFF6FF',    // Blue-50
    rose: '#E11D48',         // Rose-600 (Alert, High Risk, Critical)
    roseLight: '#FFF1F2',    // Rose-50
    amber: '#D97706',        // Amber-600 (Warning, Moderate Risk)
    amberLight: '#FFFBEB',   // Amber-50
  },

  typography: {
    fontSans: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
  },

  chartPalette: [
    '#4F46E5', // Indigo
    '#059669', // Emerald
    '#2563EB', // Blue
    '#D97706', // Amber
    '#E11D48', // Rose
    '#7C3AED', // Purple
    '#0891B2', // Cyan
  ],
};
