/**
 * Writing several picked stories in a row: the remaining story slugs travel in `?queue=a,b,c`.
 * After posting one, the share page offers the next story with the rest of the queue.
 */
export function nextHref(queue: string[]): string {
  const [next, ...rest] = queue;
  return `/studio/story/${next}${rest.length ? `?queue=${rest.join(",")}` : ""}`;
}

/** Keep `?queue=` on a link, when there is one. */
export function withQueue(href: string, queue: string[]): string {
  if (!queue.length) return href;
  const [path, hash] = href.split("#");
  return `${path}${path.includes("?") ? "&" : "?"}queue=${queue.join(",")}${hash ? `#${hash}` : ""}`;
}
