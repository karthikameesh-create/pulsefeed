import { Film, Layers, MessageSquare, Newspaper } from "lucide-react";

const filters = [
  { value: "all", label: "All content", Icon: Layers },
  { value: "news", label: "News", Icon: Newspaper },
  { value: "movie", label: "Movies", Icon: Film },
  { value: "social", label: "Social", Icon: MessageSquare },
] as const;

export type Filter = (typeof filters)[number]["value"];

export function ContentFilters({ filter, setFilter, shortLabel = false }: {
  filter: Filter;
  setFilter: (value: Filter) => void;
  shortLabel?: boolean;
}) {
  return (
    <div className="filter-group" role="group" aria-label="Filter by content type">
      {filters.map(({ value, label, Icon }) => (
        <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
          <Icon size={15} aria-hidden="true" />
          {shortLabel && value === "all" ? "All" : label}
        </button>
      ))}
    </div>
  );
}
