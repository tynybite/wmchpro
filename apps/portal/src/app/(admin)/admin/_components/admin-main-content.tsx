"use client";

import React from "react";
import { useSidebar } from "./sidebar-context";
import { DashboardHeader } from "@/components/dashboard-header";

export function AdminMainContent({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <main
      className="transition-all duration-300 max-lg:ml-0"
      style={{ marginLeft: undefined }}
    >
      {/* Use CSS class for lg+ and inline for dynamic sidebar width */}
      <style>{`
        @media (min-width: 1024px) {
          .admin-main { margin-left: ${collapsed ? 68 : 260}px; }
        }
      `}</style>
      <div className="admin-main flex flex-col min-h-dvh transition-all duration-300">
        <DashboardHeader />
        <div className="flex-1 p-6 lg:p-8 pt-16 lg:pt-8">
          {children}
        </div>
      </div>
    </main>
  );
}
