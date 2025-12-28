import React, { useEffect, useMemo } from 'react';
import { AppState, AppStateStatus } from 'react-native';

import { useBackendConfig } from '@/src/contexts/BackendConfigContext';
import { flushUploadQueue } from '@/src/services/uploadQueueService';

export function UploadQueueManager() {
  const { config, isLoaded } = useBackendConfig();

  const configKey = useMemo(() => {
    return `${config.baseUrl}::${config.apiKey}`;
  }, [config.apiKey, config.baseUrl]);

  useEffect(() => {
    if (!isLoaded) return;

    void flushUploadQueue();

    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void flushUploadQueue();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    void flushUploadQueue();
  }, [configKey, isLoaded]);

  return null;
}
