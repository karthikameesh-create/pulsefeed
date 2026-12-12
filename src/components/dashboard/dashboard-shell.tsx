import type { ReactNode } from "react";
import { DashboardHeader } from "./dashboard-header";
import { Sidebar } from "./sidebar";

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Sidebar />
      <div className="dashboard-workspace">
        <DashboardHeader />
        <main id="main-content" tabIndex={-1} className="dashboard-main">
          {children}
        </main>
      </div>
    </div>
  );
}
