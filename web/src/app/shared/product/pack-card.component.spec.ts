import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { BasketStore } from '../../data/basket.store';
import { Pack } from '../../data/pack.model';
import { PackCardComponent } from './pack-card.component';

const PACK: Pack = {
  id: 3,
  title: 'Старт',
  seats: '5 работни места',
  image: { url: '/p.webp', alt: 'Оборудван офис' },
  items: ['5 лаптопа', 'Wi-Fi рутер'],
  note: 'Цена според избраната конфигурация',
  cta_label: 'Поискай оферта за пакета',
};

function render() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(PackCardComponent);
  fixture.componentRef.setInput('pack', PACK);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PackCardComponent', () => {
  it('renders the photo, title, seats, items, note and CTA link', () => {
    const el = render();
    expect(el.querySelector('img.pack-photo')!.getAttribute('alt')).toBe('Оборудван офис');
    expect(el.querySelector('.title')!.textContent).toBe('Старт');
    expect(el.querySelector('.seats')!.textContent).toBe('5 работни места');
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('.note')!.textContent).toBe('Цена според избраната конфигурация');
    const cta = el.querySelector('a.cta')!;
    expect(cta.getAttribute('href')).toBe('/zapitvane');
    expect(cta.textContent).toBe('Поискай оферта за пакета');
  });

  it('the CTA adds the pack to the quote and then navigates', async () => {
    const el = render();
    const add = vi.spyOn(TestBed.inject(BasketStore), 'addToQuote').mockResolvedValue(true);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    el.querySelector('a.cta')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await new Promise((r) => setTimeout(r));
    expect(add).toHaveBeenCalledWith({ packId: 3 });
    expect(nav).toHaveBeenCalledWith('/zapitvane');
  });

  it('stays on the page when adding fails', async () => {
    const el = render();
    vi.spyOn(TestBed.inject(BasketStore), 'addToQuote').mockResolvedValue(false);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    el.querySelector('a.cta')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );
    await new Promise((r) => setTimeout(r));
    expect(nav).not.toHaveBeenCalled();
  });
});
