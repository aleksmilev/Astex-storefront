import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OrderListItem, ProfileOrdersComponent } from './profile-orders.component';

function setup(orders?: OrderListItem[]) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const f = TestBed.createComponent(ProfileOrdersComponent);
  if (orders) f.componentRef.setInput('orders', orders);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('ProfileOrdersComponent', () => {
  it('shows the empty state with a catalog link', () => {
    const el = setup();
    expect(el.querySelector('h2')!.textContent).toBe('Моите поръчки');
    expect(el.textContent).toContain('Все още нямате поръчки.');
    expect(el.textContent).toContain('Когато направите поръчка, ще я намерите тук.');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/katalog');
    expect(el.querySelector('.profile-order-list')).toBeNull();
  });

  it('lists orders with dd.mm.yyyy dates and euro totals', () => {
    const el = setup([
      { number: 'AX-1', date: '2026-12-12', qty: 3, total_cents: 124800, state: 'Доставена' },
    ]);
    const row = el.querySelector('article')!;
    expect(row.textContent).toContain('AX-1');
    expect(row.textContent).toContain('12.12.2026');
    expect(row.textContent).toContain('3 бр.');
    expect(row.textContent).toContain('€');
    expect(row.textContent).not.toContain('лв');
    expect(row.querySelector('.profile-order-state')!.textContent).toBe('Доставена');
    expect(el.textContent).not.toContain('Все още нямате поръчки.');
  });
});

describe('ProfileOrdersComponent as a routed page', () => {
  it('renders the empty state when the router binds no `orders` input', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [{ path: 'profil/porachki', component: ProfileOrdersComponent }],
          withComponentInputBinding(),
        ),
      ],
    });
    const harness = await RouterTestingHarness.create('/profil/porachki');
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Все още нямате поръчки.');
  });
});
