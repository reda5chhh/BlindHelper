import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type ScanResult = {
  text: string;
  rawText: string;
  blocks: any[];
  createdAt: number;
};

type ScanContextValue = {
  scan: ScanResult | null;
  setScan: (scan: ScanResult) => void;
  clearScan: () => void;
};

const ScanContext = createContext<ScanContextValue | null>(null);

export function ScanProvider({ children }: { children: React.ReactNode }) {
  const [scan, setScanState] = useState<ScanResult | null>(null);

  const setScan = useCallback((next: ScanResult) => {
    setScanState(next);
  }, []);

  const clearScan = useCallback(() => {
    setScanState(null);
  }, []);

  const value = useMemo<ScanContextValue>(
    () => ({
      scan,
      setScan,
      clearScan,
    }),
    [scan, setScan, clearScan]
  );

  return <ScanContext.Provider value={value}>{children}</ScanContext.Provider>;
}

export function useScan() {
  const ctx = useContext(ScanContext);
  if (!ctx) {
    throw new Error('useScan must be used within ScanProvider');
  }

  return ctx;
}
