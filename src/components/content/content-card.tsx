import { Film, Heart, MessageSquare, Newspaper, Share2, Star } from "lucide-react";
import type { ContentItem, MovieRecommendation, NewsArticle, SocialMediaPost } from "@/types/content";
import { ContentImage, NewsArt } from "./content-image";

const typeDetails = {
  news: { label: "News", Icon: Newspaper },
  movie: { label: "Movie", Icon: Film },
  social: { label: "Social", Icon: MessageSquare },
};

function ContentTypeBadge({ type }: { type: ContentItem["type"] }) {
  const { label, Icon } = typeDetails[type];

  return (
    <span className="content-type" data-type={type}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const timestampFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
});

function PublishedAt({ value, includeTime = false }: { value?: string; includeTime?: boolean }) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return <time dateTime={value}>{(includeTime ? timestampFormat : dateFormat).format(date)}</time>;
}

function Tags({ tags }: { tags: readonly string[] }) {
  if (!tags.length) return null;

  return (
    <ul className="content-tags" aria-label="Topics">
      {tags.map((tag) => <li key={tag}>{tag}</li>)}
    </ul>
  );
}

function NewsCard({ item, featured }: { item: NewsArticle; featured: boolean }) {
  return (
    <article className={featured ? "content-card featured-card" : "content-card news-card"}>
      <NewsArt src={item.imageUrl} featured={featured} />
      <div className="card-body">
        {featured ? <p className="feature-kicker">Featured story</p> : <ContentTypeBadge type={item.type} />}
        <h3>{item.title}</h3>
        <p className="card-description">{item.description}</p>
        <Tags tags={item.tags} />
        <div className="card-meta">
          <span>{item.source}</span>
          <PublishedAt value={item.publishedAt} />
        </div>
      </div>
    </article>
  );
}

function MovieCard({ item }: { item: MovieRecommendation }) {
  return (
    <article className="content-card movie-card">
      <div className="card-body">
        <ContentTypeBadge type={item.type} />
        <div className="movie-lead">
          <div className="card-art movie-art">
            <ContentImage src={item.imageUrl} kind="movie" alt={`Poster for ${item.title}`} sizes="100px" />
          </div>
          <div className="movie-heading">
            <h3>{item.title}</h3>
            <div className="movie-meta">
              {item.releaseYear !== undefined && <span>{item.releaseYear}</span>}
              {item.rating !== undefined && (
                <span className="movie-rating">
                  <Star size={14} aria-hidden="true" />
                  <span>{item.rating.toFixed(1)}<span className="sr-only"> out of 10</span></span>
                </span>
              )}
            </div>
          </div>
        </div>
        <p className="card-description">{item.description}</p>
        <Tags tags={item.tags} />
        <div className="card-meta"><span>{item.source}</span></div>
      </div>
    </article>
  );
}

function SocialCard({ item }: { item: SocialMediaPost }) {
  const { authorName, authorHandle, authorDescriptor, engagement } = item;
  const tone = Array.from(authorHandle).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 4;
  const initials = (authorName ?? item.title).trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("");

  return (
    <article className="content-card social-card">
      <div className="card-body">
        <div className="social-context">
          <ContentTypeBadge type={item.type} />
          {item.category && <span>{item.category}</span>}
        </div>
        <div className="social-author">
          <span className="author-avatar" data-tone={tone} aria-hidden="true">{initials}</span>
          <div>
            {authorName ? <strong>{authorName}</strong> : <h3>{item.title}</h3>}
            <p>{authorHandle}</p>
            <p>{authorDescriptor}{authorDescriptor && item.publishedAt && " · "}
              <PublishedAt value={item.publishedAt} includeTime={!authorName} />
            </p>
          </div>
        </div>
        {authorName && <h3>{item.title}</h3>}
        <p className="card-description social-post">{item.description}</p>
        <Tags tags={item.tags} />
        <footer className="card-meta">
          <span>{item.source}{engagement && " and engagement"}</span>
          {engagement && (
            <ul className="social-stats" aria-label="Simulated engagement">
              <li><Heart aria-hidden="true" size={14} />{engagement.likes}<span className="sr-only"> likes</span></li>
              <li><MessageSquare aria-hidden="true" size={14} />{engagement.comments}<span className="sr-only"> comments</span></li>
              <li><Share2 aria-hidden="true" size={14} />{engagement.shares}<span className="sr-only"> shares</span></li>
            </ul>
          )}
        </footer>
      </div>
    </article>
  );
}

export function ContentCard({ item, featured = false }: { item: ContentItem; featured?: boolean }) {
  switch (item.type) {
    case "news": return <NewsCard item={item} featured={featured} />;
    case "movie": return <MovieCard item={item} />;
    case "social": return <SocialCard item={item} />;
  }
}
