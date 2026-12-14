export const localArt = /^\/art\/(night-train|city-block|after-the-tide|paper-orbit|repair-cafe)\.svg$/;
const posterPrefix = "https://image.tmdb.org/t/p/w500/";

export function isPoster(src: string) {
  return src.startsWith(posterPrefix) && /^[\w-]+\.(jpg|jpeg|png|webp)$/i.test(src.slice(posterPrefix.length));
}
