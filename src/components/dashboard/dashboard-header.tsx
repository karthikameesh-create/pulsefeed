import { Search } from "lucide-react";
import { MobileNavigation } from "./mobile-navigation";
import { PageContext } from "./navigation";

export function DashboardHeader() {
  return (
    <header className="dashboard-header">
      <div className="header-context">
        <MobileNavigation />
        <PageContext />
      </div>
      <div className="search-preview">
        <Search size={17} aria-hidden="true" />
        <label className="sr-only" htmlFor="dashboard-search">Search feed</label>
        <input id="dashboard-search" type="search" placeholder="Search feed" disabled aria-describedby="search-availability" />
        <span id="search-availability">Coming soon</span>
      </div>
    </header>
  );
}
