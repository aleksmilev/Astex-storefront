import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { BasketStore } from '../../data/basket.store';
import { Pack } from '../../data/pack.model';
import { SeoService } from '../../core/seo/seo.service';
import { PACKS_INTRO, PacksPage } from './packs-page.component';

const pack = (id: number, title: string): Pack =>
  ({
    id,
    title,
    seats: '5 работни места',
    image: null,
    items: ['5 лаптопа'],
    note: 'Примерно съдържание',
    cta_label: 'Поискай оферта за пакета',
  }) as Pack;

function setup(packs: Pack[]) {
  const addToQuote = vi.fn().mockResolvedValue(true);
  const setDescription = vi.fn();
  const setCanonical = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'zapitvane', children: [] }]),
      { provide: ActivatedRoute, useValue: { data: of({ packs }) } },
      { provide: BasketStore, useValue: { addToQuote } },
      { provide: SeoService, useValue: { setDescription, setCanonical } },
    ],
  });
  const f = TestBed.createComponent(PacksPage);
  f.detectChanges();
  return { el: f.nativeElement as HTMLElement, addToQuote, setDescription, setCanonical };
}

describe('PacksPage', () => {
  it('renders the heading, the intro and the packs in API order', () => {
    const { el } = setup([pack(2, 'Екип'), pack(1, 'Старт')]);
    expect(el.querySelector('h1')!.textContent).toBe('Готови офис пакети');
    expect(el.textContent).toContain(PACKS_INTRO);
    const titles = [...el.querySelectorAll('astex-pack-card .title')].map((t) => t.textContent);
    expect(titles).toEqual(['Екип', 'Старт']);
  });

  it('the card button adds the pack to the quote list and opens the quote page', async () => {
    const { el, addToQuote } = setup([pack(7, 'Екип')]);
    el.querySelector<HTMLAnchorElement>('astex-pack-card a.cta')!.click();
    expect(addToQuote).toHaveBeenCalledWith({ packId: 7 });
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/zapitvane'));
  });

  it('shows the empty panel when there are no packs', () => {
    const { el } = setup([]);
    expect(el.querySelector('astex-pack-card')).toBeNull();
    expect(el.textContent).toContain('В момента няма налични пакети.');
  });

  it('sets the description to the intro and the canonical URL', () => {
    const { setDescription, setCanonical } = setup([]);
    expect(setDescription).toHaveBeenCalledWith(PACKS_INTRO);
    expect(setCanonical).toHaveBeenCalledWith('/paketi');
  });
});
