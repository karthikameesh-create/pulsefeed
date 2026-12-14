import { expect, it } from "vitest";
import { feedArgs, topicIds } from "@/features/feed/preferences";
import { ranked, relevance } from "@/server/feed/relevance";
import { socialCategories, type SocialMediaPost } from "@/types/content";

const post: SocialMediaPost = {
  id: "a", type: "social", title: "Train daily", description: "", tags: [], source: "Demo", authorHandle: "@demo",
};

it("uses whole tokens and counts each signal once", () => {
  expect(relevance(post, ["technology"])).toBe(0);
  const category = { ...post, category: socialCategories[0] };
  expect(relevance(category, ["technology"])).toBe(50);
  const tagged = { ...category, tags: ["#AI", "Tech"] };
  expect(relevance(tagged, ["technology"])).toBe(80);
  expect(relevance({ ...tagged, authorDescriptor: "AI tools engineer" }, ["technology"])).toBe(100);
  expect(relevance({ ...post, description: "Open source developer" }, ["programming"])).toBe(20);
});

it("keeps provider order on ties and for broad or empty interests", () => {
  const match = { ...post, title: "Film", id: "z" };
  const items = [post, match, { ...match, id: "b" }];
  expect(ranked(items, ["movies"]).map(item => item.id)).toEqual(["z", "b", "a"]);
  expect(ranked(items, topicIds)).toEqual(items);
  expect(ranked(items, [])).toEqual(items);
});

it("normalizes equivalent selections and ignores irrelevant preferences", () => {
  const [tech, dev] = socialCategories;
  const args = feedArgs("all", "science", ["social", "movie"], [tech, dev]);
  expect(args).toEqual(feedArgs("all", "business", ["movie", "social"], [dev, tech]));
  expect(args).not.toEqual(feedArgs("all", "science", ["movie", "social"], [tech]));
  expect(feedArgs("all", "sports", ["news"], [])).toEqual(feedArgs("all", "sports", ["news"], socialCategories));
  expect(feedArgs("movie", "sports", ["news"], [tech])).toEqual({ type: "movie", category: "technology" });
});
