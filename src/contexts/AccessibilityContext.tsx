import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { getJson, setJson } from '@/src/services/storageService';

export type FontSizeSetting = 'small' | 'normal' | 'large';

export type AccessibilitySettings = {
  voiceLanguage: string;
  speakRate: number;
  highContrast: boolean;
  dyslexiaFont: boolean;
  fontSize: FontSizeSetting;
  imageResizeMax: number; // Max dimension for image preprocessing (1000-3000px)
};

const DEFAULT_SETTINGS: AccessibilitySettings = {
  voiceLanguage: 'en-US',
  speakRate: 1.0,
  highContrast: false,
  dyslexiaFont: false,
  fontSize: 'normal',
  imageResizeMax: 2000, // Default: 2000px max dimension
};

const STORAGE_KEY = 'blindreader.settings.v1';

type AccessibilityContextValue = {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => void;
  resetSettings: () => void;
  isLoaded: boolean;
};

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        const stored = await getJson<Partial<AccessibilitySettings>>(STORAGE_KEY);
        if (stored && isMounted) {
          setSettings((prev) => ({ ...prev, ...stored }));
        }
      } finally {
        if (isMounted) setIsLoaded(true);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    setJson(STORAGE_KEY, settings);
  }, [isLoaded, settings]);

  const updateSettings = useCallback((partial: Partial<AccessibilitySettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const value = useMemo<AccessibilityContextValue>(
    () => ({
      settings,
      updateSettings,
      resetSettings,
      isLoaded,
    }),
    [settings, updateSettings, resetSettings, isLoaded]
  );

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used within AccessibilityProvider');
  }

  return ctx;
}

export function getFontSizeScale(fontSize: FontSizeSetting): number {
  switch (fontSize) {
    case 'small':
      return 0.9;
    case 'large':
      return 1.2;
    case 'normal':
    default:
      return 1.0;
  }
}
