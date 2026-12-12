/** Public base URL of the shop, used for canonical links, sitemap and Open Graph. */
export function getSiteUrl(): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && !configured.includes('MY_')) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through
    }
  }
  return 'https://frebbys-cosmetics.netlify.app';
}

/** Trim a description to a search-friendly length without cutting mid-word. */
export function toMetaDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}…`;
}
