import { metaText } from '../../core/seo/seo-text';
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

/**
 * Meta description (segment 16 rule 2): the category's `meta_description`, else the start of its description,
 * else "{name} с фактура, гаранция и цена за количество от Astex."; fixed texts for all products and promotions;
 * none for a search (it is `noindex`).
 */
export function listingDescription(pool: Pool, head: CategoryHead | null): string | null {
  switch (pool.kind) {
    case 'category': {
      if (!head) {
        return null;
      }
      const meta = head.meta_description?.trim();
      if (meta) {
        return meta;
      }
      const text = head.description?.trim();
      return text
        ? metaText(text)
        : `${head.name} с фактура, гаранция и цена за количество от Astex.`;
    }
    case 'promo':
      return 'Актуални промоции на ИТ техника и софтуер за бизнеса.';
    case 'search':
      return null;
    case 'all':
      return 'Лаптопи, компютри, монитори, мрежово оборудване, софтуер и услуги за фирми с фактура и отстъпки за количество.';
  }
}
