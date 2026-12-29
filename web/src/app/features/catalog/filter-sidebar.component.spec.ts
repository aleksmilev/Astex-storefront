import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Facet, ListingState } from './catalog.model';
import { FilterSidebarComponent, FilterToggle } from './filter-sidebar.component';
import { emptyListingState } from './listing-query';

const facets = (): Facet[] => [
  {
    key: 'availability',
    label: 'Наличност',
    kind: 'availability',
    values: [
      { value: 'in_stock', label: 'В наличност', count: 8, in_pool: true },
      { value: 'on_request', label: 'По заявка', count: 0, in_pool: true },
    ],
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
  { key: 'attr.cpu', label: 'Процесор', kind: 'attribute', values: [] },
  {
    key: 'attr.screen_in',
    label: 'Екран',
    kind: 'attribute',
    values: [{ value: '15,6"', label: '15,6"', count: 2, in_pool: true }],
  },
];

function setup(state: ListingState = emptyListingState(), list: Facet[] = facets()) {
  const fixture: ComponentFixture<FilterSidebarComponent> =
    TestBed.createComponent(FilterSidebarComponent);
  fixture.componentRef.setInput('facets', list);
  fixture.componentRef.setInput('state', state);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const toggles: FilterToggle[] = [];
  let cleared = 0;
  fixture.componentInstance.toggle.subscribe((t) => toggles.push(t));
  fixture.componentInstance.clear.subscribe(() => cleared++);
  return { fixture, el, toggles, cleared: () => cleared };
}

describe('FilterSidebarComponent', () => {
  it('renders the groups in order with labels, counts and the landmark attributes', () => {
    const { el } = setup();
    expect(el.id).toBe('catalog-filters');
    expect(el.getAttribute('aria-label')).toBe('Филтри');
    expect([...el.querySelectorAll('summary')].map((s) => s.textContent)).toEqual([
      'Наличност',
      'Марка',
      'Екран',
    ]);
    const first = el.querySelector('.filter-option')!;
    expect(first.querySelector('span')!.textContent).toBe('В наличност');
    expect(first.querySelector('small')!.textContent).toBe('8');
  });

  it('omits groups without values and keeps zero-count values checkable', () => {
    const { el } = setup();
    expect(el.textContent).not.toContain('Процесор');
    const zero = [...el.querySelectorAll('.filter-option')].find((o) =>
      o.textContent!.includes('По заявка'),
    )!;
    expect(zero.querySelector('small')!.textContent).toBe('0');
    expect(zero.querySelector('input')!.disabled).toBe(false);
  });

  it('hides values that are not in the pool, but shows a checked one', () => {
    const list = facets();
    list[1].values[1].in_pool = false;
    const hidden = setup(emptyListingState(), list);
    expect(hidden.el.textContent).not.toContain('HP');

    const shown = setup({ ...emptyListingState(), brand: ['hp'] }, list);
    expect(shown.el.textContent).toContain('HP');
  });

  it('shows a checked value the API no longer lists, with its token and count 0', () => {
    const { el } = setup({ ...emptyListingState(), brand: ['lenovo'] });
    const option = [...el.querySelectorAll('.filter-option')].find((o) =>
      o.textContent!.includes('lenovo'),
    )!;
    expect(option.querySelector('input')!.checked).toBe(true);
    expect(option.querySelector('small')!.textContent).toBe('0');
  });

  it('checks the selected values', () => {
    const { el } = setup({
      ...emptyListingState(),
      availability: ['in_stock'],
      attr: { screen_in: ['15,6"'] },
    });
    const checked = [...el.querySelectorAll<HTMLInputElement>('input:checked')].map(
      (i) => i.parentElement!.querySelector('span')!.textContent,
    );
    expect(checked).toEqual(['В наличност', '15,6"']);
  });

  it('emits toggle with the group key and the value', () => {
    const { el, toggles } = setup();
    const inputs = el.querySelectorAll<HTMLInputElement>('input');
    inputs[2].click();
    inputs[4].click();
    expect(toggles).toEqual([
      { group: 'brand', value: 'dell' },
      { group: 'attr.screen_in', value: '15,6"' },
    ]);
  });

  it('emits clear from "Изчисти"', () => {
    const { el, cleared } = setup();
    const button = el.querySelector<HTMLButtonElement>('.text-button')!;
    expect(button.textContent).toBe('Изчисти');
    button.click();
    expect(cleared()).toBe(1);
  });

  it('asks to close on Escape only while open', () => {
    const { fixture, el } = setup();
    let closed = 0;
    fixture.componentInstance.closeRequested.subscribe(() => closed++);
    const press = () =>
      el
        .querySelector('input')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    press();
    expect(closed).toBe(0);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    press();
    expect(closed).toBe(1);
  });

  it('binds filters-open', () => {
    const { fixture, el } = setup();
    expect(el.classList.contains('filters-open')).toBe(false);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    expect(el.classList.contains('filters-open')).toBe(true);
  });
});
