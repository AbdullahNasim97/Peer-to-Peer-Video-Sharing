/**
 * Nearcast Mobile — Theme Design System
 * 6 curated themes with OLED pitch-black, synthwave, nord, solarized, and minimal palettes.
 */

export type MobileThemeId = 'nearcast' | 'cobalt' | 'oled' | 'synthwave' | 'nord' | 'solarized' | 'minimal';

export interface MobileTheme {
  id: MobileThemeId;
  name: string;
  badge: string;
  description: string;
  isDark: boolean;
  colors: {
    bgApp: string;
    bgCard: string;
    bgElevated: string;
    bgInput: string;
    border: string;
    borderLight: string;
    
    primary: string;
    primaryDark: string;
    primaryTint: string;
    accent: string;
    
    live: string;
    liveTint: string;
    
    danger: string;
    dangerDark: string;
    dangerTint: string;
    
    warning: string;
    warningTint: string;
    
    text: string;
    textSecondary: string;
    textMuted: string;
    textDisabled: string;
  };
  radius: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    full: number;
  };
  typography: {
    mono: string;
  };
}

const baseRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

const baseTypography = {
  mono: 'Courier',
};

export const themePresets: Record<MobileThemeId, MobileTheme> = {
  nearcast: {
    id: 'nearcast',
    name: 'Nearcast Ember',
    badge: 'Default',
    description: 'Neutral ink surfaces with warm ember orange accents',
    isDark: true,
    colors: {
      bgApp: '#0b0d11',
      bgCard: '#12151b',
      bgElevated: '#1a1e26',
      bgInput: '#161a21',
      border: '#2e3542',
      borderLight: 'rgba(255, 255, 255, 0.1)',
      primary: '#c2410c',
      primaryDark: '#9a3412',
      primaryTint: 'rgba(251, 146, 60, 0.15)',
      accent: '#fb923c',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#eab308',
      warningTint: 'rgba(234, 179, 8, 0.15)',
      text: '#f4f5f7',
      textSecondary: '#9ea6b4',
      textMuted: '#8b94a3',
      textDisabled: '#4b5362',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
  cobalt: {
    id: 'cobalt',
    name: 'Obsidian Cobalt',
    badge: 'Blue',
    description: 'Electric sky accents against obsidian dark slate surfaces',
    isDark: true,
    colors: {
      bgApp: '#090d16',
      bgCard: '#0f172a',
      bgElevated: '#1e293b',
      bgInput: '#141d2e',
      border: '#253248',
      borderLight: 'rgba(255, 255, 255, 0.1)',
      primary: '#0284c7',
      primaryDark: '#0369a1',
      primaryTint: 'rgba(2, 132, 199, 0.15)',
      accent: '#38bdf8',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#f59e0b',
      warningTint: 'rgba(245, 158, 11, 0.15)',
      text: '#f8fafc',
      textSecondary: '#94a3b8',
      textMuted: '#64748b',
      textDisabled: '#475569',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
  oled: {
    id: 'oled',
    name: 'Midnight OLED',
    badge: 'OLED',
    description: 'Pitch black pure battery saver with vibrant neon emerald',
    isDark: true,
    colors: {
      bgApp: '#000000',
      bgCard: '#0a0a0a',
      bgElevated: '#141414',
      bgInput: '#111111',
      border: '#222222',
      borderLight: 'rgba(255, 255, 255, 0.08)',
      primary: '#10b981',
      primaryDark: '#059669',
      primaryTint: 'rgba(16, 185, 129, 0.15)',
      accent: '#34d399',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#f59e0b',
      warningTint: 'rgba(245, 158, 11, 0.15)',
      text: '#f9fafb',
      textSecondary: '#9ca3af',
      textMuted: '#6b7280',
      textDisabled: '#4b5563',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
  synthwave: {
    id: 'synthwave',
    name: 'Cyber Synthwave',
    badge: 'Retro',
    description: 'Deep violet glow with neon magenta and cyan highlights',
    isDark: true,
    colors: {
      bgApp: '#0f0c1b',
      bgCard: '#181329',
      bgElevated: '#241c3d',
      bgInput: '#1e1834',
      border: '#3b2f63',
      borderLight: 'rgba(236, 72, 153, 0.15)',
      primary: '#ec4899',
      primaryDark: '#be185d',
      primaryTint: 'rgba(236, 72, 153, 0.15)',
      accent: '#06b6d4',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#f59e0b',
      warningTint: 'rgba(245, 158, 11, 0.15)',
      text: '#fdf4ff',
      textSecondary: '#c084fc',
      textMuted: '#8b5cf6',
      textDisabled: '#6b21a8',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
  nord: {
    id: 'nord',
    name: 'Nord Frost',
    badge: 'Cool',
    description: 'Arctic dusk palette inspired by sub-zero Nordic glaciers',
    isDark: true,
    colors: {
      bgApp: '#1e222a',
      bgCard: '#242933',
      bgElevated: '#2e3440',
      bgInput: '#2b313d',
      border: '#3b4252',
      borderLight: 'rgba(136, 192, 208, 0.15)',
      primary: '#88c0d0',
      primaryDark: '#5e81ac',
      primaryTint: 'rgba(136, 192, 208, 0.15)',
      accent: '#81a1c1',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#f59e0b',
      warningTint: 'rgba(245, 158, 11, 0.15)',
      text: '#eceff4',
      textSecondary: '#d8dee9',
      textMuted: '#94a3b8',
      textDisabled: '#4c566a',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
  solarized: {
    id: 'solarized',
    name: 'Solarized Cyber',
    badge: 'Warm',
    description: 'Deep oceanic emerald-teal background with cyber amber energy',
    isDark: true,
    colors: {
      bgApp: '#071318',
      bgCard: '#0c1f26',
      bgElevated: '#102933',
      bgInput: '#0e242c',
      border: '#1d4657',
      borderLight: 'rgba(245, 158, 11, 0.15)',
      primary: '#f59e0b',
      primaryDark: '#d97706',
      primaryTint: 'rgba(245, 158, 11, 0.15)',
      accent: '#fbbf24',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#f59e0b',
      warningTint: 'rgba(245, 158, 11, 0.15)',
      text: '#fdf6e3',
      textSecondary: '#93a1a1',
      textMuted: '#657b83',
      textDisabled: '#586e75',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
  minimal: {
    id: 'minimal',
    name: 'Daylight',
    badge: 'Light',
    description: 'Warm paper-white surfaces with ember orange accents',
    isDark: false,
    colors: {
      bgApp: '#faf9f7',
      bgCard: '#ffffff',
      bgElevated: '#f3f2ef',
      bgInput: '#faf9f7',
      border: '#d6d3cc',
      borderLight: 'rgba(0, 0, 0, 0.08)',
      primary: '#c2410c',
      primaryDark: '#9a3412',
      primaryTint: 'rgba(194, 65, 12, 0.12)',
      accent: '#9a3412',
      live: '#10b981',
      liveTint: 'rgba(16, 185, 129, 0.15)',
      danger: '#ef4444',
      dangerDark: '#dc2626',
      dangerTint: 'rgba(239, 68, 68, 0.15)',
      warning: '#f59e0b',
      warningTint: 'rgba(245, 158, 11, 0.15)',
      text: '#0f172a',
      textSecondary: '#475569',
      textMuted: '#64748b',
      textDisabled: '#94a3b8',
    },
    radius: baseRadius,
    typography: baseTypography,
  },
};

import { mobileStorage } from '../services/storage';

let currentThemeId: MobileThemeId = (() => {
  const saved = mobileStorage.getItem('nearcast_theme') as MobileThemeId;
  return saved && themePresets[saved] ? saved : 'nearcast';
})();

export function setActiveTheme(id: MobileThemeId) {
  if (themePresets[id]) {
    currentThemeId = id;
  }
}

export function getActiveTheme(): MobileTheme {
  return themePresets[currentThemeId] || themePresets.nearcast;
}

export const theme: MobileTheme = new Proxy({} as MobileTheme, {
  get(_target, prop: keyof MobileTheme) {
    const active = themePresets[currentThemeId] || themePresets.nearcast;
    return active[prop];
  },
});
