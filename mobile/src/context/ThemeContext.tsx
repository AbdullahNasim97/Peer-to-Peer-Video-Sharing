/**
 * mobile/src/context/ThemeContext.tsx
 * Manages mobile theme selection and persistence across app restarts.
 */

import React, { createContext, useContext, useState } from 'react';
import { themePresets, setActiveTheme, type MobileTheme, type MobileThemeId } from '../styles/theme';
import { mobileStorage } from '../services/storage';

interface MobileThemeContextType {
  themeId: MobileThemeId;
  theme: MobileTheme;
  setTheme: (id: MobileThemeId) => void;
  availableThemes: MobileTheme[];
}

const ThemeContext = createContext<MobileThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeId] = useState<MobileThemeId>(() => {
    const saved = mobileStorage.getItem('fluxcast_theme') as MobileThemeId;
    return saved && themePresets[saved] ? saved : 'cobalt';
  });

  const setTheme = (id: MobileThemeId) => {
    if (themePresets[id]) {
      setActiveTheme(id);
      setThemeId(id);
      mobileStorage.setItem('fluxcast_theme', id);
    }
  };

  const currentTheme = themePresets[themeId] || themePresets.cobalt;
  const availableThemes = Object.values(themePresets);

  return (
    <ThemeContext.Provider
      value={{
        themeId,
        theme: currentTheme,
        setTheme,
        availableThemes,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
