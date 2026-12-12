import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { Navigation } from "./navigation";

export function Sidebar() {
  return (
    <aside className="desktop-sidebar" aria-label="Workspace sidebar">
      <Link href="/" className="sidebar-brand"><Wordmark /></Link>
      <Navigation />
    </aside>
  );
}
