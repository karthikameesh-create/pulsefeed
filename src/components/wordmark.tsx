import { Activity } from "lucide-react";

export function Wordmark() {
  return (
    <div className="inline-flex items-center gap-3 text-xl font-semibold tracking-tight">
      <span className="grid size-10 place-items-center rounded-control border border-accent/30 bg-accent/15 text-accent-soft">
        <Activity aria-hidden="true" className="size-5" strokeWidth={2} />
      </span>
      <span>PulseFeed</span>
    </div>
  );
}
