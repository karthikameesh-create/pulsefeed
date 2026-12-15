export function isExternalUrl(value: string): boolean {
  if (!/^https?:\/\/[^/\s]/i.test(value) || /[\s\\\p{Cc}]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}
