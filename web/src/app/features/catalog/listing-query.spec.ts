import { ListingState } from './catalog.model';
import {
  canonicalFor,
  cleared,
  emptyListingState,
  hasFilters,
  parseListingUrl,
  parsePage,
  robotsFor,
  toApiParams,
  toQueryParams,
  withSort,
  withToggled,
  withoutValue,
} from './listing-query';

const ATTRS = ['cpu', 'ram_gb', 'screen_in'];

const full = (): ListingState => ({
  availability: ['in_stock', 'on_request'],
  price: ['lt100', '100-499', '500-999', 'gte1000'],
  brand: ['dell', 'hp'],
  attr: { cpu: ['Core i5'], ram_gb: ['16', '32'], screen_in: ['15,6"', '14"'] },
  sort: 'price_asc',
  page: 3,
});

describe('listing-query', () => {
  describe('parseListingUrl', () => {
    it('reads every group', () => {
      const state = parseListingUrl(
        {
          marka: 'dell,hp',
          nalichnost: 'v-nalichnost,po-zayavka',
          tsena: 'do-100,100-499,500-999,ot-1000',
          cpu: 'Core i5',
          ram_gb: '16,32',
          sort: 'tsena-vazh',
          stranitsa: '3',
        },
        ATTRS,
      );
      expect(state).toEqual({
        availability: ['in_stock', 'on_request'],
        price: ['lt100', '100-499', '500-999', 'gte1000'],
        brand: ['dell', 'hp'],
        attr: { cpu: ['Core i5'], ram_gb: ['16', '32'] },
        sort: 'price_asc',
        page: 3,
      });
    });

    it('maps both sort tokens and falls back to the default', () => {
      expect(parseListingUrl({ sort: 'tsena-nizh' }, []).sort).toBe('price_desc');
      expect(parseListingUrl({ sort: 'tsena-vazh' }, []).sort).toBe('price_asc');
      expect(parseListingUrl({ sort: 'nqma-takova' }, []).sort).toBe('rec');
    });

    it('drops unknown values, unknown params and attribute keys the category does not have', () => {
      const state = parseListingUrl(
        {
          nalichnost: 'v-nalichnost,navsyakade',
          tsena: 'ot-1000,evtino',
          marka: 'dell,<script>',
          ram_gb: '16',
          foo: 'bar',
        },
        ['cpu'],
      );
      expect(state).toEqual({
        ...emptyListingState(),
        availability: ['in_stock'],
        price: ['gte1000'],
        brand: ['dell'],
      });
    });

    it('ignores attribute keys that collide with the fixed params', () => {
      expect(parseListingUrl({ sort: 'tsena-vazh' }, ['sort']).attr).toEqual({});
    });

    it('accepts repeated params and removes duplicates', () => {
      const state = parseListingUrl({ marka: ['dell', 'hp,dell'] }, []);
      expect(state.brand).toEqual(['dell', 'hp']);
    });

    it('normalises the page', () => {
      expect(parsePage('abc')).toBe(1);
      expect(parsePage('0')).toBe(1);
      expect(parsePage('-2')).toBe(1);
      expect(parsePage('2.5')).toBe(1);
      expect(parsePage('')).toBe(1);
      expect(parsePage(undefined)).toBe(1);
      expect(parsePage('7')).toBe(7);
      expect(parsePage(['4', '9'])).toBe(4);
      expect(parseListingUrl({ stranitsa: 'abc' }, []).page).toBe(1);
      expect(parseListingUrl({ stranitsa: '0' }, []).page).toBe(1);
    });
  });

  describe('toQueryParams', () => {
    it('round-trips every group, including a value with a comma', () => {
      const state = full();
      const params = toQueryParams(state, ATTRS);
      expect(params['screen_in']).toBe('15%2C6",14"');
      // The router decodes the query string once, so parse what it hands back.
      expect(parseListingUrl(params, ATTRS)).toEqual({
        ...state,
        attr: { cpu: ['Core i5'], ram_gb: ['16', '32'], screen_in: ['15,6"', '14"'] },
      });
    });

    it('uses a stable key order: q, marka, nalichnost, tsena, attributes, sort, stranitsa', () => {
      expect(Object.keys(toQueryParams(full(), ATTRS, 'dell'))).toEqual([
        'q',
        'marka',
        'nalichnost',
        'tsena',
        'cpu',
        'ram_gb',
        'screen_in',
        'sort',
        'stranitsa',
      ]);
    });

    it('orders values in facet order regardless of the selection order', () => {
      const state: ListingState = {
        ...emptyListingState(),
        availability: ['on_request', 'in_stock'],
        price: ['gte1000', 'lt100'],
      };
      expect(toQueryParams(state, [])).toEqual({
        nalichnost: 'v-nalichnost,po-zayavka',
        tsena: 'do-100,ot-1000',
      });
    });

    it('orders attributes by the attribute order, not the state order', () => {
      const state: ListingState = {
        ...emptyListingState(),
        attr: { screen_in: ['14"'], cpu: ['Core i3'] },
      };
      expect(Object.keys(toQueryParams(state, ATTRS))).toEqual(['cpu', 'screen_in']);
    });

    it('leaves out defaults: no filters, sort rec and page 1', () => {
      expect(toQueryParams(emptyListingState(), ATTRS)).toEqual({});
      expect(toQueryParams({ ...emptyListingState(), page: 2 }, ATTRS)).toEqual({ stranitsa: '2' });
    });

    it('keeps a trimmed q first and skips a blank one', () => {
      expect(toQueryParams(emptyListingState(), [], '  dell  ')).toEqual({ q: 'dell' });
      expect(toQueryParams(emptyListingState(), [], '   ')).toEqual({});
    });
  });

  describe('toApiParams', () => {
    const state = full();

    it('all pool', () => {
      const params = toApiParams({ kind: 'all' }, emptyListingState());
      expect(params).toEqual({ per_page: 24 });
    });

    it('category pool with every filter', () => {
      expect(toApiParams({ kind: 'category', slug: 'laptopi' }, state)).toEqual({
        category: 'laptopi',
        'availability[]': ['in_stock', 'on_request'],
        'price[]': ['lt100', '100-499', '500-999', 'gte1000'],
        'brand[]': ['dell', 'hp'],
        'attr[cpu][]': ['Core i5'],
        'attr[ram_gb][]': ['16', '32'],
        'attr[screen_in][]': ['15,6"', '14"'],
        sort: 'price_asc',
        page: 3,
        per_page: 24,
      });
    });

    it('promo pool', () => {
      expect(toApiParams({ kind: 'promo' }, emptyListingState())).toEqual({
        promo: '1',
        per_page: 24,
      });
    });

    it('search pool trims q and never sends attribute filters', () => {
      expect(toApiParams({ kind: 'search', q: ' dell ' }, state)).toMatchObject({ q: 'dell' });
      const params = toApiParams({ kind: 'search', q: 'dell' }, state);
      expect(Object.keys(params).some((k) => k.startsWith('attr['))).toBe(false);
    });
  });

  describe('state changes', () => {
    it('toggles a value on and off, resets the page and keeps the rest', () => {
      const on = withToggled(full(), 'brand', 'lenovo');
      expect(on.brand).toEqual(['dell', 'hp', 'lenovo']);
      expect(on.page).toBe(1);
      expect(on.sort).toBe('price_asc');
      const off = withToggled(on, 'brand', 'dell');
      expect(off.brand).toEqual(['hp', 'lenovo']);
    });

    it('toggles availability, price and attribute groups', () => {
      let state = withToggled(emptyListingState(), 'availability', 'in_stock');
      state = withToggled(state, 'price', 'gte1000');
      state = withToggled(state, 'attr.ram_gb', '16');
      expect(state).toMatchObject({
        availability: ['in_stock'],
        price: ['gte1000'],
        attr: { ram_gb: ['16'] },
      });
      state = withToggled(state, 'attr.ram_gb', '16');
      expect(state.attr).toEqual({});
    });

    it('does not mutate the input', () => {
      const state = full();
      const copy = structuredClone(state);
      withToggled(state, 'attr.cpu', 'Core i3');
      withoutValue(state, 'attr.ram_gb', '16');
      cleared(state);
      expect(state).toEqual(copy);
    });

    it('withoutValue removes one value and resets the page', () => {
      const state = withoutValue(full(), 'attr.ram_gb', '16');
      expect(state.attr['ram_gb']).toEqual(['32']);
      expect(state.page).toBe(1);
      expect(withoutValue(full(), 'brand', 'nope').brand).toEqual(['dell', 'hp']);
    });

    it('cleared drops every filter, keeps the sort and goes to page 1', () => {
      expect(cleared(full())).toEqual({ ...emptyListingState(), sort: 'price_asc' });
    });

    it('withSort sets the sort and resets the page', () => {
      const state = withSort(full(), 'price_desc');
      expect(state.sort).toBe('price_desc');
      expect(state.page).toBe(1);
      expect(state.brand).toEqual(['dell', 'hp']);
    });

    it('hasFilters ignores sort and page', () => {
      expect(hasFilters({ ...emptyListingState(), sort: 'price_asc', page: 4 })).toBe(false);
      expect(hasFilters(withToggled(emptyListingState(), 'attr.cpu', 'Core i5'))).toBe(true);
    });
  });
});

describe('canonicalFor and robotsFor', () => {
  const all = { kind: 'all' } as const;
  const cat = { kind: 'category', slug: 'laptopi' } as const;
  const filtered: ListingState = { ...emptyListingState(), brand: ['dell'], sort: 'price_asc' };

  it('canonical is the pool URL without filters or sort', () => {
    expect(canonicalFor(all, filtered)).toBe('/katalog');
    expect(canonicalFor(cat, filtered)).toBe('/katalog/laptopi');
    expect(canonicalFor({ kind: 'promo' }, filtered)).toBe('/promotsii');
  });

  it('canonical keeps the page above 1', () => {
    expect(canonicalFor(cat, { ...filtered, page: 2 })).toBe('/katalog/laptopi?stranitsa=2');
    expect(canonicalFor(cat, { ...emptyListingState(), page: 1 })).toBe('/katalog/laptopi');
  });

  it('canonical of a search keeps q (encoded) and the page', () => {
    expect(canonicalFor({ kind: 'search', q: 'dell xps' }, filtered)).toBe('/tarsene?q=dell+xps');
    expect(canonicalFor({ kind: 'search', q: 'dell' }, { ...filtered, page: 3 })).toBe(
      '/tarsene?q=dell&stranitsa=3',
    );
  });

  it('is indexable only without filters and with the default sort', () => {
    expect(robotsFor(cat, emptyListingState())).toBeNull();
    expect(robotsFor(cat, { ...emptyListingState(), page: 2 })).toBeNull();
    expect(robotsFor(cat, filtered)).toBe('noindex,follow');
    expect(robotsFor(all, { ...emptyListingState(), sort: 'price_desc' })).toBe('noindex,follow');
    expect(robotsFor(all, { ...emptyListingState(), attr: { cpu: ['Core i5'] } })).toBe(
      'noindex,follow',
    );
  });

  it('search is always noindex', () => {
    expect(robotsFor({ kind: 'search', q: 'dell' }, emptyListingState())).toBe('noindex,follow');
  });
});
