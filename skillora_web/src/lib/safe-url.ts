/** Only a path on this site. Anything else could send a person who just signed in to another website. */
export function internalPath(value?: string | null) {
  return value && /^\/(?![/\\])/.test(value) ? value : null;
}

/** A link typed by another user. Drops javascript:, data: and other schemes that run code. */
export function externalUrl(value?: string | null) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
