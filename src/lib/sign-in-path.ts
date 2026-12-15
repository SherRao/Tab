/** Add the return path, if any, to a URL as its `next`. */
export function withNext(url: string, next: string | null): string {
  if (!next) return url;
  return `${url}${url.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}`;
}

/** The sign-in page, returning to `next` (a path on this site) afterwards. */
export function signInPath(next: string | null = null): string {
  return withNext("/signin", next);
}
