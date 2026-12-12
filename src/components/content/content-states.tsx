import { AlertCircle, Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ title, description, icon: Icon = Inbox, children }: {
  title: string;
  description: string;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <section className="content-state">
      <span className="state-icon"><Icon aria-hidden="true" size={24} /></span>
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </section>
  );
}

export function ContentError({ description, onRetry }: { description: string; onRetry?: () => void }) {
  return (
    <section className="content-state">
      <span className="state-icon"><AlertCircle aria-hidden="true" size={24} /></span>
      <div role="alert">
        <h2>Content couldn’t load</h2>
        <p>{description}</p>
      </div>
      {onRetry && <button className="action-link" type="button" onClick={onRetry}>Try again</button>}
    </section>
  );
}

export function ContentSkeleton() {
  return (
    <div className="content-card skeleton-card" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}
