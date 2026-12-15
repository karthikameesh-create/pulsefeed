import type { ContentItem } from "@/types/content";

const titles = [
  ["Harbor lab maps the night sky", "The Harbor Clock", "Harbor telescope build notes"],
  ["Solar ferry finishes trials", "Orbit in June", "Open data study circle"],
  ["Island observatory opens", "Harbor at Dawn", "Harbor robotics meetup"],
  ["New reef sensors launch", "A Season of Glass", "Weekend design challenge"],
];

function trio(index: number): ContentItem[] {
  const [news, movie, social] = titles[index];
  const shared = {
    publishedAt: `2025-04-0${4 - index}T12:00:00.000Z`,
    tags: ["Science", "Technology"],
  };
  return [
    {
      ...shared, id: `news-${index}`, type: "news", title: news,
      description: "Researchers share the first readings from their field instruments.",
      author: "Lee Reed", source: "Estuary Bulletin",
    },
    {
      ...shared, id: `movie-${index}`, type: "movie", title: movie,
      description: "Two cartographers race to chart a disappearing coastline.",
      source: "TMDB", rating: 8.2, releaseYear: 2024,
    },
    {
      ...shared, id: `social-${index}`, type: "social", title: social,
      description: "Our club has published the project files for new contributors.",
      source: "Simulated community", authorHandle: "@skyworks", authorName: "Jo Lake",
      category: "Science and Innovation", engagement: { likes: 30 - index, comments: 4, shares: 1 },
    },
  ];
}

export const first = [...trio(0), ...trio(1)];
export const second = [...trio(2), ...trio(3)];
