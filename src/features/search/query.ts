export function normalizeQuery(value: string) {
  return value.trim().replace(/\s+/gu, " ");
}

export function validQuery(value: string) {
  const length = Array.from(normalizeQuery(value)).length;
  return length >= 2 && length <= 100 && !/\p{Cc}/u.test(value);
}
