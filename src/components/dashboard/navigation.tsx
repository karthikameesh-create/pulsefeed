"use client";

import { Bookmark, LayoutGrid, Settings, TrendingUp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { selectFavoriteCount } from "@/features/favorites/favorites-slice";
import { useAppSelector } from "@/store/hooks";

function FavoriteCount() {
  const count = useAppSelector(selectFavoriteCount);
  return (
    <span className="favorite-count">
      <span aria-hidden="true">{count > 999 ? "999+" : count}</span>
      <span className="sr-only">{count} saved</span>
    </span>
  );
}

const routes = [
  { href: "/", label: "For You", Icon: LayoutGrid },
  { href: "/trending", label: "Trending", Icon: TrendingUp },
  { href: "/favorites", label: "Favorites", Icon: Bookmark },
  { href: "/settings", label: "Settings", Icon: Settings },
] as const;

export function Navigation({ onSelect }: { onSelect?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard">
      <ul className="nav-list">
        {routes.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="nav-link"
              aria-current={pathname === href ? "page" : undefined}
              onClick={(event) => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  onSelect?.();
                }
              }}
            >
              <Icon size={18} aria-hidden="true" />
              {label}{" "}
              {href === "/favorites" && <FavoriteCount />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PageContext() {
  const pathname = usePathname();
  const route = routes.find(({ href }) => href === pathname);

  return (
    <div className="page-context">
      <span className="workspace-label">Workspace</span>
      <span className="context-divider" aria-hidden="true">/</span>
      <span>{route?.label ?? "PulseFeed"}</span>
    </div>
  );
}
