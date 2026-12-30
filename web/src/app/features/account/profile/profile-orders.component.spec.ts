import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MyOrderListItem, MyOrdersApi } from '../../../data/my-orders.service';
import { ProfileOrdersComponent } from './profile-orders.component';

const row = (over: Partial<MyOrderListItem> = {}): MyOrderListItem => ({
  number: 'AX-1234567',
  created_at: '2026-12-12T10:00:00+00:00',
  items_qty: 3,
  total: { ex_vat: 104000, inc_vat: 124800 },
  status: 'placed',
  status_label: 'Нова',
  ...over,
});

async function open(list: ReturnType<typeof vi.fn>, url = '/profil/porachki') {
  TestBed.configureTestingModule({
    providers: [
      { provide: MyOrdersApi, useValue: { list } },
      provideRouter([{ path: 'profil/porachki', component: ProfileOrdersComponent }]),
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  harness.detectChanges();
  return { harness, el: harness.routeNativeElement as HTMLElement };
}

const page = (data: MyOrderListItem[], last_page = 1, p = 1) => ({
  data,
  meta: { total: data.length, page: p, per_page: 10, last_page },
});

describe('ProfileOrdersComponent', () => {
  it('shows the empty state with a catalog link', async () => {
    const { el } = await open(vi.fn().mockResolvedValue(page([])));

    expect(el.querySelector('h2')!.textContent).toBe('Моите поръчки');
    expect(el.textContent).toContain('Все още нямате поръчки.');
    expect(el.textContent).toContain('Когато направите поръчка, ще я намерите тук.');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/katalog');
    expect(el.querySelector('.profile-order-list')).toBeNull();
  });

  it('lists orders with dd.mm.yyyy dates, the total with VAT and the status label', async () => {
    const { el } = await open(vi.fn().mockResolvedValue(page([row()])));

    const article = el.querySelector('article')!;
    expect(article.textContent).toContain('#AX-1234567');
    expect(article.querySelector('a')!.getAttribute('href')).toBe('/profil/porachki/AX-1234567');
    expect(article.textContent).toContain('12.12.2026');
    expect(article.textContent).toContain('3 бр.');
    expect(article.textContent).toContain('1 248,00 €');
    expect(article.textContent).not.toContain('лв');
    expect(article.querySelector('.profile-order-state')!.textContent).toBe('Нова');
    expect(el.textContent).not.toContain('Все още нямате поръчки.');
  });

  it('asks for the page in ?stranitsa= and shows pagination only for several pages', async () => {
    const list = vi.fn().mockResolvedValue(page([row()], 3, 2));
    const { el } = await open(list, '/profil/porachki?stranitsa=2');

    expect(list).toHaveBeenCalledWith(2);
    expect(el.querySelector('astex-pagination nav')).not.toBeNull();
    expect(el.querySelector('astex-pagination [aria-current=page]')!.textContent).toBe('2');
  });

  it('treats a bad page as page 1 and hides pagination for one page', async () => {
    const list = vi.fn().mockResolvedValue(page([row()]));
    const { el } = await open(list, '/profil/porachki?stranitsa=abc');

    expect(list).toHaveBeenCalledWith(1);
    expect(el.querySelector('astex-pagination nav')).toBeNull();
  });

  it('shows an error with a retry', async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(page([row()]));
    const { harness, el } = await open(list);

    expect(el.querySelector('[role=alert]')!.textContent).toContain(
      'Поръчките не могат да бъдат заредени.',
    );
    el.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(el.querySelector('article')).not.toBeNull();
  });
});
