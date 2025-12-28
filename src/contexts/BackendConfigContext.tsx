import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { getJson, setJson } from '@/src/services/storageService';
import { setBackendClientConfig } from '@/src/services/backendService';

export type BackendConfig = {
  baseUrl: string;
  apiKey: string;
};

const DEFAULT_CONFIG: BackendConfig = {
  baseUrl: '',
  apiKey: '',
};

const STORAGE_KEY = 'blindreader.backendConfig.v1';

type BackendConfigContextValue = {
  config: BackendConfig;
  updateConfig: (partial: Partial<BackendConfig>) => void;
  resetConfig: () => void;
  isLoaded: boolean;
};

const BackendConfigContext = createContext<BackendConfigContextValue | null>(null);

export function BackendConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<BackendConfig>(DEFAULT_CONFIG);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        const stored = await getJson<Partial<BackendConfig>>(STORAGE_KEY);
        if (stored && isMounted) {
          setConfig((prev) => ({ ...prev, ...stored }));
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
    setJson(STORAGE_KEY, config);
  }, [config, isLoaded]);

  useEffect(() => {
    setBackendClientConfig({
      baseUrl: config.baseUrl.trim() ? config.baseUrl : undefined,
      apiKey: config.apiKey.trim() ? config.apiKey : undefined,
    });
  }, [config.apiKey, config.baseUrl]);

  const updateConfig = useCallback((partial: Partial<BackendConfig>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
  }, []);

  const value = useMemo<BackendConfigContextValue>(
    () => ({
      config,
      updateConfig,
      resetConfig,
      isLoaded,
    }),
    [config, isLoaded, resetConfig, updateConfig]
  );

  return <BackendConfigContext.Provider value={value}>{children}</BackendConfigContext.Provider>;
}

export function useBackendConfig() {
  const ctx = useContext(BackendConfigContext);
  if (!ctx) {
    throw new Error('useBackendConfig must be used within BackendConfigProvider');
  }

  return ctx;
}
