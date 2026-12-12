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

export function ContentImage({ src, kind, sizes }: {
  src?: string;
  kind: "news" | "movie";
  sizes: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();

  if (!src || failedSource === src) return <ImageFallback kind={kind} />;

  return (
    <Image
      src={src}
      fill
      sizes={sizes}
      alt=""
      onError={() => setFailedSource(src)}
      className="object-cover"
    />
  );
}
