import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApiError } from '../../../core/api/api.service';
import { MyOrder, MyOrdersApi } from '../../../data/my-orders.service';
import { OrderDetailComponent } from './order-detail.component';

const ORDER: MyOrder = {
  number: 'AX-1234567',
  created_at: '2026-12-12T10:00:00+00:00',
  status: 'shipped',
  status_label: 'Изпратена',
  items: [
    {
      name: 'Lenovo ThinkPad E16',
      sku: 'AX-1001',
      options: [{ label: 'RAM', choice: '32 GB', extra_cents: 7000 }],
      qty: 5,
      unit: { ex_vat: 66833, inc_vat: 80200 },
      line: { ex_vat: 334165, inc_vat: 400998 },
      image: '/storage/x.webp',
      slug: 'lenovo-e16',
    },
    {
      name: 'Стар продукт',
      sku: 'AX-2',
      options: [],
      qty: 1,
      unit: { ex_vat: 1000, inc_vat: 1200 },
      line: { ex_vat: 1000, inc_vat: 1200 },
      image: null,
      slug: null,
    },
  ],
  totals: {
    subtotal: { ex_vat: 335165, inc_vat: 402198 },
    shipping: { ex_vat: 590, inc_vat: 708 },
    vat: { ex_vat: 67151 },
    total: { inc_vat: 402906 },
  },
  delivery: {
    method: 'delivery',
    method_label: 'Доставка до адрес',
    city: 'София',
    address: 'бул. Витоша 10',
  },
  customer: {
    name: 'Иван Петров',
    email: 'ivan@example.bg',
    phone: '+359 88 123 4567',
    company: 'Алфа ЕООД',
    eik: '123456789',
  },
  notes: null,
  history: [
    { at: '2026-12-12T10:00:00+00:00', label: 'Нова' },
    { at: '2026-12-13T10:00:00+00:00', label: 'Изпратена' },
  ],
  shipment_ref: 'SHIP-9',
  is_paid: false,
  payment_label: 'Очаква плащане',
};

async function open(get: ReturnType<typeof vi.fn>) {
  TestBed.configureTestingModule({
    providers: [
      { provide: MyOrdersApi, useValue: { get } },
      provideRouter([{ path: 'profil/porachki/:number', component: OrderDetailComponent }]),
    ],
  });
  const harness = await RouterTestingHarness.create('/profil/porachki/AX-1234567');
  await harness.fixture.whenStable();
  harness.detectChanges();
  return harness.routeNativeElement as HTMLElement;
}

describe('OrderDetailComponent', () => {
  it('shows the header, items with VAT prices, totals, delivery, payment and history', async () => {
    const get = vi.fn().mockResolvedValue(ORDER);
    const el = await open(get);

    expect(get).toHaveBeenCalledWith('AX-1234567');
    expect(el.querySelector('h2')!.textContent).toBe('Поръчка #AX-1234567');
    expect(el.querySelector('.profile-order-state')!.textContent).toBe('Изпратена');
    expect(el.querySelector('.head small')!.textContent).toBe('12.12.2026');

    const items = el.querySelectorAll('.item');
    expect(items[0].textContent).toContain('RAM: 32 GB');
    expect(items[0].textContent).toContain('5 бр.');
    expect(items[0].textContent).toContain('4 009,98 €');
    expect(items[0].textContent).toContain('802,00 € / бр. с ДДС');
    expect(items[0].querySelector('a')!.getAttribute('href')).toBe('/produkt/lenovo-e16');
    expect(items[1].querySelector('a')).toBeNull();

    const text = el.textContent!;
    expect(text).toContain('Стоки без ДДС');
    expect(text).toContain('ДДС 20 %');
    expect(text).toContain('Общо с ДДС');
    expect(text).toContain('4 029,06 €');
    expect(text).toContain('Доставка до адрес, София');
    expect(text).toContain('Алфа ЕООД');
    expect(text).toContain('Очаква плащане');
    expect(text).toContain('Номер на пратка: SHIP-9');
    expect(el.querySelectorAll('.history li').length).toBe(2);
    expect(el.querySelector('.history li')!.textContent).toContain('Нова');
    expect(text).not.toMatch(/проформа|бележка/i);
    expect(el.querySelector('a[href="/profil/porachki"]')!.textContent).toContain(
      'Към моите поръчки',
    );
  });

  it('shows the not-found message with a way back', async () => {
    const el = await open(vi.fn().mockRejectedValue(new ApiError(404, 'x')));

    expect(el.textContent).toContain('Поръчката не е намерена.');
    expect(el.querySelector('a[href="/profil/porachki"]')!.textContent).toContain(
      'Към моите поръчки',
    );
  });

  it('shows a retry for other failures', async () => {
    const el = await open(vi.fn().mockRejectedValue(new ApiError(500, 'x')));

    expect(el.querySelector('[role=alert]')!.textContent).toContain(
      'Поръчката не може да бъде заредена.',
    );
  });
});
