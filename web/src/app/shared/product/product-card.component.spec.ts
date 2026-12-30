import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { VatModeService } from '../../core/vat-mode.service';
import { BasketStore } from '../../data/basket.store';
import { FavoritesStore } from '../../data/favorites.store';
import { ProductCardComponent } from './product-card.component';
import { card } from './product.spec-helpers';

function render(c = card()) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(ProductCardComponent);
  fixture.componentRef.setInput('card', c);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('ProductCardComponent', () => {
  beforeEach(() => {
    document.cookie = 'astex_vat=0; Path=/';
  });

  it('renders brand, name link, spec, availability, image and data-product-id', () => {
    const { el } = render();
    expect(el.getAttribute('data-product-id')).toBe('9');
    expect(el.querySelector('.brand')!.textContent).toBe('Dell');
    const name = el.querySelector<HTMLAnchorElement>('.name')!;
    expect(name.getAttribute('href')).toBe('/produkt/monitor-ax-1009');
    expect(el.querySelector('.spec')!.textContent).toBe('Full HD · IPS');
    expect(el.querySelector('.availability')!.textContent).toBe('В наличност');
    expect(el.querySelector('.availability')!.classList.contains('instock')).toBe(true);
    const img = el.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/c.webp');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('width')).toBe('480'); // the card variant of a 512 px original
    expect(img.getAttribute('srcset')).toContain('480w');
    expect(el.querySelector('.image-link')!.getAttribute('aria-label')).toBe('Монитор 24"');
  });

  it('a promo card shows "Промоция −15%" and the struck regular price', () => {
    const { el } = render(
      card({
        price: {
          selling: { ex_vat: 8500, inc_vat: 10200 },
          regular: { ex_vat: 10000, inc_vat: 12000 },
          promo: true,
          badge: '−15%',
        },
      }),
    );
    expect(el.querySelector('.tag')!.textContent).toBe('Промоция −15%');
    expect(el.querySelector('s.old-price')!.textContent).toBe('100,00 €');
    expect(el.querySelector('.price')!.textContent).toBe('85,00 €');
  });

  it('an on-request card shows "Попитай" to #product-question and no cart button', () => {
    const { el } = render(card({ in_stock: false }));
    expect(el.querySelector('.availability')!.textContent).toBe('По заявка');
    const ask = el.querySelector<HTMLAnchorElement>('.actions a')!;
    expect(ask.textContent).toBe('Попитай');
    expect(ask.getAttribute('href')).toBe('/produkt/monitor-ax-1009#product-question');
    expect(el.querySelector('button[aria-label="Добави в количката"]')).toBeNull();
    expect(el.querySelector('button[aria-label="Добави в запитване за оферта"]')).not.toBeNull();
  });

  it('the VAT switch changes the price and the alt line', () => {
    const { fixture, el } = render();
    expect(el.querySelector('.price')!.textContent).toBe('118,15 €');
    expect(el.querySelector('.alt')!.textContent).toContain('с ДДС: 141,78 €');
    TestBed.inject(VatModeService).toggle(true);
    fixture.detectChanges();
    expect(el.querySelector('.price')!.textContent).toBe('141,78 €');
    expect(el.querySelector('.vat-label')!.textContent).toBe('с ДДС');
    expect(el.querySelector('.alt')!.textContent).toContain('без ДДС: 118,15 €');
  });

  it('the heart reflects favorites, toggles aria-pressed and the title, and calls the store', () => {
    const { fixture, el } = render();
    const heart = el.querySelector<HTMLButtonElement>('.favorite')!;
    expect(heart.getAttribute('aria-pressed')).toBe('false');
    expect(heart.title).toBe('Добави в любими');
    expect(heart.textContent!.trim()).toBe('♡');

    vi.spyOn(TestBed.inject(FavoritesStore), 'isFavorite').mockReturnValue(true);
    const toggle = vi
      .spyOn(TestBed.inject(FavoritesStore), 'toggleFavorite')
      .mockResolvedValue(true);
    fixture.componentRef.setInput('card', card({ id: 10 }));
    fixture.detectChanges();
    expect(heart.getAttribute('aria-pressed')).toBe('true');
    expect(heart.title).toBe('Премахни от любими');
    expect(heart.textContent!.trim()).toBe('♥');
    heart.click();
    expect(toggle).toHaveBeenCalledWith(10);
  });

  it('"В количката" adds the product, "Оферта" adds it to the quote', () => {
    const { el } = render();
    const store = TestBed.inject(BasketStore);
    const cart = vi.spyOn(store, 'addToCart').mockResolvedValue(true);
    const quote = vi.spyOn(store, 'addToQuote').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('button[aria-label="Добави в количката"]')!.click();
    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Добави в запитване за оферта"]',
    )!.click();
    expect(cart).toHaveBeenCalledWith(9);
    expect(quote).toHaveBeenCalledWith({ productId: 9 });
  });

  it('a click on the image area opens the product, but not on the heart', async () => {
    const { el } = render();
    const router = TestBed.inject(Router);
    const nav = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    el.querySelector<HTMLElement>('.visual')!.click();
    expect(nav).toHaveBeenCalledWith('/produkt/monitor-ax-1009');
    nav.mockClear();
    el.querySelector<HTMLButtonElement>('.favorite')!.click();
    expect(nav).not.toHaveBeenCalled();
  });
});
