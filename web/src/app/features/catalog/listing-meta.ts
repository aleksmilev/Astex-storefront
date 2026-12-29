import { CategoryHead, CategoryResult, Pool } from './catalog.model';

/** What the page does with a category lookup (segment 09 rule 18). */
export type CategoryOutcome =
  | { kind: 'render'; head: CategoryHead }
  | { kind: 'redirect301'; url: string }
  | { kind: 'notFound' };

export function resolveCategoryOutcome(result: CategoryResult): CategoryOutcome {
  switch (result.kind) {
    case 'listing':
      return { kind: 'render', head: result.head };
    case 'page':
      return { kind: 'redirect301', url: result.path };
    case 'renamed':
      return { kind: 'redirect301', url: `/katalog/${result.slug}` };
    case 'missing':
      return { kind: 'notFound' };
  }
}

export function listingTitle(pool: Pool, head: CategoryHead | null): string {
  switch (pool.kind) {
    case 'category':
      return head?.name ?? 'Страницата не е намерена';
    case 'promo':
      return 'Промоции';
    case 'search':
      return 'Резултати от търсене';
    case 'all':
      return 'Всички продукти';
  }
}

/** The paragraph next to the h1: the search query, or the category hint; nothing for all products and promotions. */
export function listingSubtitle(pool: Pool): string {
  switch (pool.kind) {
    case 'search':
      return `За „${pool.q}“`;
    case 'category':
      return 'Изберете според марка, цена и наличност.';
    default:
      return '';
  }
}

const DESCRIPTION_LENGTH = 155;

/** Meta description: category meta, then the start of its description, then a fallback per pool. */
export function listingDescription(pool: Pool, head: CategoryHead | null): string {
  if (pool.kind === 'category' && head) {
    const meta = head.meta_description?.trim();
    if (meta) {
      return meta;
    }
    const text = head.description?.trim();
    if (text) {
      return text.length > DESCRIPTION_LENGTH ? text.slice(0, DESCRIPTION_LENGTH).trimEnd() : text;
    }
    return `${head.name} за бизнеса — с фактура, гаранция и цена за количество в Astex.`;
  }
  switch (pool.kind) {
    case 'promo':
      return 'Актуални промоции в Astex — техника и софтуер за бизнеса на намалени цени.';
    case 'search':
      return `Резултати от търсене за „${pool.q}“ в Astex.`;
    default:
      return 'Всички продукти в каталога на Astex: лаптопи, компютри, монитори, мрежово оборудване, софтуер и още — с фактура и цени за количество.';
  }
}
