/** Longest meta description we write (search engines cut at about 160 characters). */
export const META_DESCRIPTION_MAX = 160;

/** Collapses whitespace and cuts at the last word that fits in `max` characters, adding "…" when shortened. */
export function metaText(text: string, max = META_DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) {
    return clean;
  }
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, '')}…`;
}
