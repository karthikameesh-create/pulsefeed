"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { normalizeQuery, validQuery } from "@/features/search/query";
import { submitSearch } from "@/features/search/search-state";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { MobileNavigation } from "./mobile-navigation";
import { PageContext } from "./navigation";

export function DashboardHeader() {
  const dispatch = useAppDispatch();
  const query = useAppSelector(state => state.search);
  const [raw, setRaw] = useState(query);
  const [previousQuery, setPreviousQuery] = useState(query);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const pathname = usePathname();
  const router = useRouter();
  const [previousPath, setPreviousPath] = useState(pathname);

  useEffect(() => () => window.clearTimeout(timer.current), [pathname]);

  // Navigation discards drafts. A search-triggered push already submitted its query.
  if (pathname !== previousPath) {
    setPreviousPath(pathname);
    setPreviousQuery(query);
    setRaw(query);
  } else if (previousQuery !== query) {
    // The Favorites return link can clear a search without remounting the header.
    setPreviousQuery(query);
    if (!query && normalizeQuery(raw) === previousQuery) setRaw("");
  }

  function submit(value: string) {
    window.clearTimeout(timer.current);
    dispatch(submitSearch(value));
    if (validQuery(value) && pathname !== "/") router.push("/");
  }

  function edit(value: string) {
    setRaw(value);
    window.clearTimeout(timer.current);
    if (composing.current) return;
    if (!validQuery(value)) {
      dispatch(submitSearch(""));
      return;
    }
    timer.current = window.setTimeout(() => submit(value), 400);
  }

  return (
    <header className="dashboard-header">
      <div className="header-context">
        <MobileNavigation />
        <PageContext />
      </div>
      <form className="dashboard-search" role="search" onSubmit={event => {
        event.preventDefault();
        if (!composing.current) submit(raw);
      }}>
        <Search size={17} aria-hidden="true" />
        <label className="sr-only" htmlFor="dashboard-search">Search feed</label>
        <input ref={input} id="dashboard-search" type="search" placeholder="Search feed"
          autoComplete="off" value={raw} aria-describedby="search-help"
          onCompositionStart={() => {
            composing.current = true;
            window.clearTimeout(timer.current);
          }}
          onCompositionEnd={event => {
            composing.current = false;
            edit(event.currentTarget.value);
          }}
          onChange={event => edit(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              edit("");
            }
          }} />
        <span id="search-help" className="sr-only">Enter 2 to 100 characters to search all sources.</span>
        {raw && <button type="button" aria-label="Clear search" onClick={() => {
          edit("");
          input.current?.focus();
        }}>Clear</button>}
        {raw.trim() && !validQuery(raw) && (
          <span className="search-hint" role="status">Use 2–100 characters without controls.</span>
        )}
      </form>
    </header>
  );
}
