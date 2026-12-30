import { CategoryHead } from './catalog.model';
import {
  listingDescription,
  listingSubtitle,
  listingTitle,
  resolveCategoryOutcome,
} from './listing-meta';

const head = (over: Partial<CategoryHead> = {}): CategoryHead => ({
  id: 1,
  name: 'Лаптопи',
  slug: 'laptopi',
  description: 'Бизнес лаптопи.',
  meta_title: null,
  meta_description: null,
  attributes: [],
  product_count: 9,
  ...over,
});
const cat = { kind: 'category', slug: 'laptopi' } as const;

describe('resolveCategoryOutcome', () => {
  it('renders a listing category', () => {
    expect(resolveCategoryOutcome({ kind: 'listing', head: head() })).toEqual({
      kind: 'render',
      head: head(),
    });
  });
  it('redirects a page category to its path', () => {
    expect(resolveCategoryOutcome({ kind: 'page', path: '/izrabotka-na-saitove' })).toEqual({
      kind: 'redirect301',
      url: '/izrabotka-na-saitove',
    });
  });
  it('redirects an old slug to the new one', () => {
    expect(resolveCategoryOutcome({ kind: 'renamed', slug: 'novi' })).toEqual({
      kind: 'redirect301',
      url: '/katalog/novi',
    });
  });
  it('reports a missing category', () => {
    expect(resolveCategoryOutcome({ kind: 'missing' })).toEqual({ kind: 'notFound' });
  });
});

describe('listing titles', () => {
  it('has a title per pool', () => {
    expect(listingTitle({ kind: 'all' }, null)).toBe('Всички продукти');
    expect(listingTitle(cat, head())).toBe('Лаптопи');
    expect(listingTitle({ kind: 'promo' }, null)).toBe('Промоции');
    expect(listingTitle({ kind: 'search', q: 'x' }, null)).toBe('Резултати от търсене');
  });

  it('has a subtitle for search and category only', () => {
    expect(listingSubtitle({ kind: 'search', q: 'dell' })).toBe('За „dell“');
    expect(listingSubtitle(cat)).toBe('Изберете според марка, цена и наличност.');
    expect(listingSubtitle({ kind: 'all' })).toBe('');
    expect(listingSubtitle({ kind: 'promo' })).toBe('');
  });
});

describe('listingDescription', () => {
  it('prefers the category meta description', () => {
    expect(listingDescription(cat, head({ meta_description: 'Мета' }))).toBe('Мета');
  });
  it('cuts a long category description at a word to at most 160 characters', () => {
    const long = 'дума '.repeat(60);
    const out = listingDescription(cat, head({ description: long }))!;
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('…')).toBe(true);
  });
  it('uses a short description whole (whitespace collapsed)', () => {
    expect(listingDescription(cat, head({ description: 'Бизнес лаптопи.\n  С фактура.' }))).toBe(
      'Бизнес лаптопи. С фактура.',
    );
  });
  it('falls back per pool', () => {
    expect(listingDescription(cat, head({ description: null }))).toBe(
      'Лаптопи с фактура, гаранция и цена за количество от Astex.',
    );
    expect(listingDescription({ kind: 'promo' }, null)).toBe(
      'Актуални промоции на ИТ техника и софтуер за бизнеса.',
    );
    expect(listingDescription({ kind: 'search', q: 'dell' }, null)).toBeNull();
    expect(listingDescription({ kind: 'all' }, null)).toBe(
      'Лаптопи, компютри, монитори, мрежово оборудване, софтуер и услуги за фирми с фактура и отстъпки за количество.',
    );
  });
});
