"use client";

import { Film, Newspaper } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

export function ImageFallback({ kind }: { kind: "news" | "movie" }) {
  const Icon = kind === "movie" ? Film : Newspaper;

  return (
    <span className="image-fallback" aria-hidden="true">
      <Icon size={30} strokeWidth={1.35} />
    </span>
  );
}

const localArt = /^\/art\/(night-train|city-block|after-the-tide|paper-orbit|repair-cafe)\.svg$/;
const posterPrefix = "https://image.tmdb.org/t/p/w500/";

function isPoster(src: string) {
  return src.startsWith(posterPrefix) && /^[\w-]+\.(jpg|jpeg|png|webp)$/i.test(src.slice(posterPrefix.length));
}

export function NewsArt({ src, featured }: { src?: string; featured: boolean }) {
  if (!src || !localArt.test(src)) return null;

  return (
    <div className="card-art news-art">
      <ContentImage
        src={src}
        kind="news"
        featured={featured}
        sizes={featured ? "(min-width: 48rem) 50vw, 100vw" : "(min-width: 76rem) 30vw, (min-width: 44rem) 50vw, 100vw"}
      />
    </div>
  );
}

export function ContentImage({ src, kind, sizes, alt = "", featured = false }: {
  src?: string;
  kind: "news" | "movie";
  sizes: string;
  alt?: string;
  featured?: boolean;
}) {
  const [failedSource, setFailedSource] = useState<string>();

  if (!src || failedSource === src || !(localArt.test(src) || (kind === "movie" && isPoster(src)))) {
    return <ImageFallback kind={kind} />;
  }

  return (
    <Image
      src={src}
      fill
      sizes={sizes}
      alt={alt}
      loading={featured ? "eager" : "lazy"}
      onError={() => setFailedSource(src)}
      className="object-cover"
    />
  );
}
