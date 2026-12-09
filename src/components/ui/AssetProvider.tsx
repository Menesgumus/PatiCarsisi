'use client';

import { createContext, useContext } from 'react';

const AssetContext = createContext<ReadonlySet<string>>(new Set());

export function AssetProvider({
  availableAssets,
  children,
}: {
  availableAssets: readonly string[];
  children: React.ReactNode;
}) {
  return (
    <AssetContext.Provider value={new Set(availableAssets)}>
      {children}
    </AssetContext.Provider>
  );
}

export function useAvailableAssets(): ReadonlySet<string> {
  return useContext(AssetContext);
}
