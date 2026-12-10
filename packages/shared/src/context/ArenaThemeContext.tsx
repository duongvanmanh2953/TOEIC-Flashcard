import { createContext, useContext, ReactNode } from 'react';
import { ARENA_THEME } from '../arena/arenaTheme';

// Create a context with the default arena theme
export const ArenaThemeContext = createContext(ARENA_THEME);

// Provider component that supplies the arena theme to its children
export const ArenaThemeProvider = ({ children }: { children: ReactNode }) => (
  <ArenaThemeContext.Provider value={ARENA_THEME}>
    {children}
  </ArenaThemeContext.Provider>
);

// Hook for consuming the arena theme context
export const useArenaTheme = () => useContext(ArenaThemeContext);
