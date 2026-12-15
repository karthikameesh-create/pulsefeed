import "server-only";
import type { NewsArticle, NewsCategory } from "@/types/content";
import type { ProviderResult } from "./contract";

const stories: [NewsCategory, string, string, string][] = [
  ["business", "looms", "Weavers share a shop window", "Three Fern Quay studios take turns setting prices and meeting customers at a shared storefront."],
  ["business", "crates", "A deposit gives bread crates another trip", "The Bramble Bakery founder tracks how often each wooden box returns to the kitchen."],
  ["business", "booths", "Students try out a one-day business", "A mentor gives each team a market stall and a small budget for supplies."],
  ["entertainment", "foley", "Radio actors bring a storm onstage", "A sheet of tin and a box of peas provide the thunder and rain in a new audio play."],
  ["entertainment", "cinema", "A silent film gets three scores", "At the Lantern Loft cinema, audiences hear the same chase scene set to jazz, strings and percussion."],
  ["entertainment", "puppets", "Paper puppets take the night train", "A student troupe uses folded tickets to tell a story about a lost conductor."],
  ["general", "seeds", "A seed library takes root at the station", "Commuters trade gardening notes and envelopes of seeds in the old ticket booth."],
  ["general", "map", "Children draw a map of quiet places", "The Moonbridge school atlas marks shady benches and courtyards where visitors can hear birds."],
  ["general", "clock", "Clock tower opens for a sound walk", "Visitors follow a winding staircase to hear the gears behind the town bells."],
  ["health", "garden", "A courtyard becomes a sensory garden", "The design pairs fragrant herbs with textured paths and shaded seats at Clover Hall."],
  ["health", "walk", "Walking club makes room for slower laps", "Volunteer guides offer shorter routes and extra meeting points during wellness week."],
  ["health", "desk", "Design students rethink the waiting room", "A clinic model includes low counters and space for families to sit together."],
  ["science", "orbit", "Astronomy club models a lunar orbit", "Students use a lamp and a clay moon to explore shadows during a tabletop eclipse."],
  ["science", "pond", "Pond watchers build a sound archive", "A biology class records the changing chorus of frogs at dusk."],
  ["science", "wind", "Paper bridges face a wind tunnel test", "A physics workshop compares folded arches with flat spans using a desktop fan."],
  ["sports", "relay", "Relay teams swap running for rowing", "Runners practice keeping time together in borrowed boats on Mirror Canal."],
  ["sports", "chess", "A chess league plays across the park", "Players walk between giant boards to make moves in three games at once."],
  ["sports", "kite", "Kite racers design a tighter turn", "Teams adjust the tails of their kites before weaving through a course of flags."],
  ["technology", "robot", "A library robot learns the shelf layout", "The robotics club tests its book cart in a maze of cardboard shelves."],
  ["technology", "code", "Coding circle opens a debugging café", "Volunteer software developers help beginners trace errors in their first programming projects."],
  ["technology", "stars", "Pocket projector puts stars on the ceiling", "An astronomy student builds a mobile planetarium from a tiny lens and a rotating disc."],
];

const articles = stories.map<NewsArticle>(([category, slug, title, description]) => ({
  type: "news", id: "demo-news:" + slug, source: "Demo news · Fictional",
  tags: [category], title, description,
}));

export function demoHeadlines(params: { page: number; pageSize: number } & (
  { category: NewsCategory } | { q: string }
)): ProviderResult<"newsapi"> {
  const { page, pageSize } = params;
  const terms = "q" in params ? params.q.toLowerCase().split(" ") : [];
  const results = articles.filter(item => {
    if ("category" in params) return item.tags.includes(params.category);
    const text = [item.title, item.description, ...item.tags].join(" ").toLowerCase();
    return terms.every(term => text.includes(term));
  });
  const end = page * pageSize;
  return {
    provider: "newsapi", ok: true, items: results.slice(end - pageSize, end),
    pagination: { page, pageSize, totalResults: results.length, nextPage: end < results.length ? page + 1 : null },
  };
}
