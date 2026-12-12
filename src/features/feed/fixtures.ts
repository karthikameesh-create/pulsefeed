import type { ContentItem, NewsArticle } from "@/types/content";

export const featuredArticle: NewsArticle = {
  id: "news-night-trains",
  type: "news",
  title: "The quiet comeback of the night train",
  description: "An illustrated look at how overnight rail could change the way we plan a weekend away, from sleeper cabins to the stations that make it work.",
  source: "Transit Notebook",
  publishedAt: "2026-05-18T09:00:00Z",
  tags: ["Transport", "Travel"],
  imageUrl: "/art/night-train.svg",
};

export const sampleFeed: readonly ContentItem[] = [
  featuredArticle,
  {
    id: "news-cooling-streets", type: "news",
    title: "What it takes to cool a city block",
    description: "A street-level guide to shade trees, permeable pavement, and what happens when neighbors plan for hotter summers together.",
    source: "The City Almanac", publishedAt: "2026-05-17T10:00:00Z",
    tags: ["Climate", "Urban design"], imageUrl: "/art/city-block.svg",
  },
  {
    id: "movie-after-the-tide", type: "movie",
    title: "After the Tide",
    description: "A sound archivist returns to her coastal hometown to capture the last days of a crumbling lighthouse.",
    source: "Fictional Film Guide", releaseYear: 2025, rating: 8.1,
    tags: ["Drama", "Indie"], imageUrl: "/art/after-the-tide.svg",
  },
  {
    id: "social-field-notes", type: "social",
    title: "Mira Chen", authorHandle: "@mirafieldnotes",
    description: "I tried leaving my phone at home for a walk and brought a tiny notebook instead. Three blocks in, I had a list of five things I’d walked past for years.",
    source: "Sample social feed", publishedAt: "2026-05-18T08:40:00Z",
    tags: ["Field notes", "Slow living"],
  },
  {
    id: "news-library-of-things", type: "news",
    title: "A neighborhood library is lending tools, seed trays, and everything you need for a first attempt at repairing your own furniture",
    description: "A fictional case study in what a library can offer when its collection extends beyond the bookshelf.",
    source: "Common Ground Journal", publishedAt: "2026-05-16T16:30:00Z",
    tags: ["Community", "Design"],
  },
  {
    id: "movie-paper-orbit", type: "movie",
    title: "Paper Orbit",
    description: "Two estranged siblings use a retired radio telescope to finish the map their mother left behind.",
    source: "Fictional Film Guide", releaseYear: 2024, rating: 7.6,
    tags: ["Sci-fi", "Mystery"], imageUrl: "/art/paper-orbit.svg",
  },
  {
    id: "social-font-day", type: "social",
    title: "Theo Grant", authorHandle: "@theotypes",
    description: "Today’s typography exercise: set one paragraph at three different measures. The typeface stays the same and the voice changes anyway.",
    source: "Sample social feed", publishedAt: "2026-05-17T13:05:00Z",
    tags: ["Typography", "Design"],
  },
  {
    id: "news-repair-cafe", type: "news",
    title: "A Saturday at the repair café",
    description: "What a toaster, a torn jacket, and a table of spare screws can teach us about the way we maintain everyday things.",
    source: "Common Ground Journal", publishedAt: "2026-05-15T09:00:00Z",
    tags: ["Community", "Repair"], imageUrl: "/art/repair-cafe.svg",
  },
  {
    id: "movie-small-hours", type: "movie",
    title: "The Small Hours",
    description: "A night-shift baker and a taxi dispatcher become unlikely friends after a power cut stalls their neighborhood.",
    source: "Fictional Film Guide", releaseYear: 2023, rating: 7.4,
    tags: ["Comedy", "Drama"],
  },
  {
    id: "social-map-room", type: "social",
    title: "Anika Rao", authorHandle: "@anikamaps",
    description: "I’m making a map of all the public benches near the river. The notes on afternoon shade are turning out to be more useful than the coordinates.",
    source: "Sample social feed", publishedAt: "2026-05-16T17:20:00Z",
    tags: ["Mapping", "Urban design"],
  },
  {
    id: "news-seasonal-skies", type: "news",
    title: "An evening guide to seasonal skies",
    description: "How a red flashlight and a familiar patch of sky can help you learn what changes overhead from month to month.",
    source: "Open Sky Review", publishedAt: "2026-05-14T19:00:00Z",
    tags: ["Science", "Outdoors"],
  },
  {
    id: "movie-orchard-line", type: "movie",
    title: "The Orchard Line",
    description: "An apprentice conductor spends a summer on a rural branch line where passengers deliver unfinished letters.",
    source: "Fictional Film Guide", releaseYear: 2026, rating: 8,
    tags: ["Fantasy", "Indie"],
  },
  {
    id: "social-weeknight-film", type: "social",
    title: "Jules Park", authorHandle: "@julesonfilm",
    description: "Our weeknight film club has one rule: pick something under 100 minutes, so there’s still time to argue about the ending.",
    source: "Sample social feed", publishedAt: "2026-05-15T20:10:00Z",
    tags: ["Film", "Community"],
  },
  {
    id: "movie-window-seat", type: "movie",
    title: "Window Seat",
    description: "An animated travel journal follows a family across four cities, with each stop told through a different sketchbook.",
    source: "Fictional Film Guide", releaseYear: 2025, rating: 7.9,
    tags: ["Animation", "Adventure"],
  },
  {
    id: "social-balcony-garden", type: "social",
    title: "Sam Ortiz", authorHandle: "@samgrows",
    description: "The basil on my balcony is happiest in a secondhand soup pot. Drainage holes and a little afternoon shade made all the difference.",
    source: "Sample social feed", publishedAt: "2026-05-14T14:25:00Z",
    tags: ["Gardening", "Slow living"],
  },
];

const trendingIds = new Set([
  "news-cooling-streets", "movie-after-the-tide", "social-field-notes",
  "news-repair-cafe", "movie-paper-orbit", "social-map-room",
]);

export const sampleTrending = sampleFeed.filter(({ id }) => trendingIds.has(id));
