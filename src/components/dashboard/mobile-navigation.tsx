"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/wordmark";
import { Navigation } from "./navigation";

const desktopQuery = "(min-width: 64rem)";

export function MobileNavigation() {
  const trigger = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function openDrawer() {
    drawer.current?.showModal();
    setOpen(true);
    closeButton.current?.focus();
  }

  function closeDrawer() {
    drawer.current?.close();
  }

  useEffect(() => {
    const desktop = window.matchMedia(desktopQuery);
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches && drawer.current?.open) drawer.current.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="mobile-navigation">
      <button
        ref={trigger}
        className="icon-button"
        type="button"
        aria-label="Open navigation"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-haspopup="dialog"
        onClick={openDrawer}
      >
        <Menu size={21} aria-hidden="true" />
      </button>
      <dialog
        ref={drawer}
        id="mobile-menu"
        className="mobile-drawer"
        aria-label="Navigation menu"
        onClose={() => {
          setOpen(false);
          // Native close events can arrive after another viewport change.
          const target = window.matchMedia(desktopQuery).matches
            ? document.querySelector<HTMLAnchorElement>('.desktop-sidebar nav a[aria-current="page"]')
              ?? document.querySelector<HTMLAnchorElement>(".desktop-sidebar nav a[href]")
            : trigger.current;
          if (target && target.checkVisibility?.() !== false) target.focus();
        }}
        onCancel={(event) => {
          event.preventDefault();
          closeDrawer();
        }}
      >
        <div className="drawer-header">
          <Wordmark />
          <button
            ref={closeButton}
            className="icon-button"
            type="button"
            aria-label="Close navigation"
            onClick={closeDrawer}
          >
            <X size={21} aria-hidden="true" />
          </button>
        </div>
        <Navigation onSelect={closeDrawer} />
      </dialog>
    </div>
  );
}
