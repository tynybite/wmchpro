"use client";

import { createContext, useContext, useState, ReactNode } from "react";

type BreadcrumbContextType = {
  customTitles: Record<string, string>;
  setCustomTitle: (pathSegment: string, title: string) => void;
};

const BreadcrumbContext = createContext<BreadcrumbContextType | undefined>(undefined);

export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [customTitles, setCustomTitles] = useState<Record<string, string>>({});

  const setCustomTitle = (pathSegment: string, title: string) => {
    setCustomTitles((prev) => {
      if (prev[pathSegment] === title) return prev;
      return { ...prev, [pathSegment]: title };
    });
  };

  return (
    <BreadcrumbContext.Provider value={{ customTitles, setCustomTitle }}>
      {children}
    </BreadcrumbContext.Provider>
  );
}

export function useBreadcrumb() {
  const context = useContext(BreadcrumbContext);
  if (!context) {
    throw new Error("useBreadcrumb must be used within a BreadcrumbProvider");
  }
  return context;
}
