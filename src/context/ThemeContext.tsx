import React, { createContext, useContext, useState, useEffect } from 'react';
import { readStoredTheme, saveTheme } from '../lib/storage';

export type ThemeId = 'nearcast' | 'cobalt' | 'oled' | 'synthwave' | 'nord' | 'solarized' | 'minimal';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  badge: string;
  isDark: boolean;
  colors: {
    bg: string;
    surface: string;
    border: string;
    primary: string;
    accent: string;
  };
}

// eslint-disable-next-line react-refresh/only-export-components
export const THEMES: ThemeOption[] = [
  {
    id: 'nearcast',
    name: 'Nearcast Ember',
    description: 'Neutral ink surfaces with warm ember orange accents',
    badge: 'Default',
    isDark: true,
    colors: {
      bg: '#0b0d11',
      surface: '#12151b',
      border: '#2e3542',
      primary: '#c2410c',
      accent: '#fb923c',
    },
  },
  {
    id: 'cobalt',
    name: 'Obsidian Cobalt',
    description: 'Electric sky accents against obsidian dark slate surfaces',
    badge: 'Blue',
    isDark: true,
    colors: {
      bg: '#090d16',
      surface: '#0f172a',
      border: '#334155',
      primary: '#0284c7',
      accent: '#38bdf8',
    },
  },
  {
    id: 'oled',
    name: 'Midnight OLED',
    description: 'Pitch black pure power saver with vibrant neon emerald accents',
    badge: 'OLED',
    isDark: true,
    colors: {
      bg: '#000000',
      surface: '#0a0a0a',
      border: '#262626',
      primary: '#10b981',
      accent: '#34d399',
    },
  },
  {
    id: 'synthwave',
    name: 'Cyber Synthwave',
    description: 'Deep electric violet glow with neon magenta and cyan highlights',
    badge: 'Retro',
    isDark: true,
    colors: {
      bg: '#0f0c1b',
      surface: '#181329',
      border: '#3b2f63',
      primary: '#ec4899',
      accent: '#06b6d4',
    },
  },
  {
    id: 'nord',
    name: 'Nord Frost',
    description: 'Arctic dusk palette inspired by sub-zero Nordic glaciers',
    badge: 'Cool',
    isDark: true,
    colors: {
      bg: '#1e222a',
      surface: '#242933',
      border: '#3b4252',
      primary: '#88c0d0',
      accent: '#81a1c1',
    },
  },
  {
    id: 'solarized',
    name: 'Solarized Cyber',
    description: 'Deep oceanic emerald-teal background with cyber amber energy',
    badge: 'Warm',
    isDark: true,
    colors: {
      bg: '#071318',
      surface: '#0c1f26',
      border: '#1a3942',
      primary: '#f59e0b',
      accent: '#fbbf24',
    },
  },
  {
    id: 'minimal',
    name: 'Daylight',
    description: 'Warm paper-white surfaces with ember orange accents',
    badge: 'Light',
    isDark: false,
    colors: {
      bg: '#faf9f7',
      surface: '#ffffff',
      border: '#d6d3cc',
      primary: '#c2410c',
      accent: '#9a3412',
    },
  },
];

interface ThemeContextType {
  theme: ThemeId;
  themeConfig: ThemeOption;
  setTheme: (theme: ThemeId) => void;
  availableThemes: ThemeOption[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    if (typeof window === 'undefined') return 'nearcast';
    const saved = readStoredTheme() as ThemeId | null;
    return THEMES.some(t => t.id === saved) ? (saved as ThemeId) : 'nearcast';
  });

  const setTheme = (newTheme: ThemeId) => {
    setThemeState(newTheme);
    saveTheme(newTheme);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const themeConfig = THEMES.find(t => t.id === theme) || THEMES[0];

  return (
    <ThemeContext.Provider value={{ theme, themeConfig, setTheme, availableThemes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};
