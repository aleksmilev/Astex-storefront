/**
 * The page numbers to show: the first and last page and the current one with its neighbours; a gap of more than
 * one page becomes `'…'` (a gap of exactly one page shows that number instead). `(5 of 10)` → `1 … 4 5 6 … 10`.
 * No window for a single page.
 */
export function pageWindow(page: number, lastPage: number): (number | '…')[] {
  if (lastPage <= 1) {
    return [];
  }
  const wanted = new Set([1, lastPage, page - 1, page, page + 1]);
  const pages = [...wanted].filter((n) => n >= 1 && n <= lastPage).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  pages.forEach((n, i) => {
    const prev = pages[i - 1];
    if (prev !== undefined && n - prev === 2) {
      out.push(prev + 1);
    } else if (prev !== undefined && n - prev > 2) {
      out.push('…');
    }
    out.push(n);
  });
  return out;
}
