"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { useAppStore } from "@/store/hooks";
import { createPersistence, type Status } from "./storage";

// Standalone Redux providers without browser persistence are immediately usable.
const Ready = createContext(true);

export function usePersistenceReady() {
  return useContext(Ready);
}

export function PersistenceController({ children }: { children: ReactNode }) {
  const store = useAppStore();
  const [connect] = useState(() => createPersistence(store));
  const [status, setStatus] = useState<Status>("pending");
  useLayoutEffect(() => connect(setStatus), [connect]);

  return (
    <Ready value={status !== "pending"}>
      {(status === "blocked" || status === "unsaved") && (
        <p role="status" className="p-2 text-center text-sm">
          {status === "blocked"
            ? "Browser saving is unavailable. Changes will last only in this tab."
            : "Changes could not be saved in this browser. Refreshing may lose them."}
        </p>
      )}
      {children}
    </Ready>
  );
}
