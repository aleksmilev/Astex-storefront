import { TestBed } from '@angular/core/testing';
import { Facet, ListingState } from './catalog.model';
import { ActiveFiltersComponent, FilterRemoval } from './active-filters.component';
import { emptyListingState } from './listing-query';

const facets: Facet[] = [
  {
    key: 'availability',
    label: 'Наличност',
    kind: 'availability',
    values: [{ value: 'in_stock', label: 'В наличност', count: 8, in_pool: true }],
  },
  {
    key: 'brand',
    label: 'Марка',
    kind: 'brand',
    values: [
      { value: 'dell', label: 'Dell', count: 2, in_pool: true },
      { value: 'hp', label: 'HP', count: 2, in_pool: true },
    ],
  },
];

function setup(state: ListingState) {
  const fixture = TestBed.createComponent(ActiveFiltersComponent);
  fixture.componentRef.setInput('facets', facets);
  fixture.componentRef.setInput('state', state);
  fixture.detectChanges();
  const removed: FilterRemoval[] = [];
  fixture.componentInstance.remove.subscribe((r) => removed.push(r));
  const buttons = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
  return { buttons, removed };
}

describe('ActiveFiltersComponent', () => {
  it('renders one chip per checked value in facet order with the aria-labels', () => {
    const { buttons } = setup({
      ...emptyListingState(),
      brand: ['hp', 'dell'],
      availability: ['in_stock'],
    });
    expect(buttons().map((b) => b.textContent!.trim())).toEqual([
      'В наличност ×',
      'Dell ×',
      'HP ×',
    ]);
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Премахни филтър В наличност',
      'Премахни филтър Dell',
      'Премахни филтър HP',
    ]);
  });

  it('shows the raw token for a value the facets do not list', () => {
    const { buttons } = setup({
      ...emptyListingState(),
      brand: ['lenovo'],
      attr: { ram_gb: ['16'] },
    });
    expect(buttons().map((b) => b.textContent!.trim())).toEqual(['lenovo ×', '16 ×']);
  });

  it('renders nothing without filters', () => {
    expect(setup(emptyListingState()).buttons()).toHaveLength(0);
  });

  it('emits the group and value of the clicked chip', () => {
    const { buttons, removed } = setup({ ...emptyListingState(), brand: ['dell'] });
    buttons()[0].click();
    expect(removed).toEqual([{ group: 'brand', value: 'dell', label: 'Dell' }]);
  });
});
