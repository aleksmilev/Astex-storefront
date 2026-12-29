import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductDeliveryComponent } from './product-delivery.component';
import { ProductDescriptionComponent } from './product-description.component';
import { SpecTableComponent } from './spec-table.component';
import { ProductDetail } from './product.model';

const norm = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();

describe('ProductDeliveryComponent', () => {
  function render(inStock: boolean, warranty: string | null) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(ProductDeliveryComponent);
    f.componentRef.setInput('inStock', inStock);
    f.componentRef.setInput('warranty', warranty);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('states the 1–3 day delivery for stocked items, the warranty and the info links', () => {
    const el = render(true, '36 месеца');
    expect(el.querySelector('h2')!.textContent).toBe('Доставка и гаранция');
    const ps = [...el.querySelectorAll('p')].map((p) => norm(p.textContent));
    expect(ps[0]).toBe('Срок за доставка на налични артикули: 1–3 работни дни.');
    expect(ps[1]).toBe('Гаранция / срок: 36 месеца.');
    const links = [...el.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);
    expect(links).toEqual([
      ['Доставка и плащане', '/info/dostavka-i-plashtane'],
      ['Гаранция и сервиз', '/info/garantsia-i-servis'],
    ]);
  });

  it('says the delivery time is confirmed on request, and "Уточнява се" without warranty', () => {
    const el = render(false, null);
    const ps = [...el.querySelectorAll('p')].map((p) => norm(p.textContent));
    expect(ps[0]).toBe('Срокът за доставка се уточнява при запитване.');
    expect(ps[1]).toBe('Гаранция / срок: Уточнява се.');
  });
});

describe('ProductDescriptionComponent', () => {
  function render(description: string, specLines: string[] = []) {
    const f = TestBed.createComponent(ProductDescriptionComponent);
    f.componentRef.setInput('description', description);
    f.componentRef.setInput('specLines', specLines);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('renders paragraphs and line breaks as text, never as HTML', () => {
    const el = render('Ред едно\nред две\n\n<b>Втори</b>');
    expect(el.querySelector('h2')!.textContent).toBe('Описание');
    const ps = el.querySelectorAll('p');
    expect(ps).toHaveLength(2);
    expect(ps[0].querySelectorAll('br')).toHaveLength(1);
    expect(norm(ps[0].textContent)).toBe('Ред едно ред две');
    expect(ps[1].querySelector('b')).toBeNull();
    expect(norm(ps[1].textContent)).toBe('<b>Втори</b>');
  });

  it('falls back to the spec lines joined with " · "', () => {
    const el = render('', ['Core Ultra 5', '16 GB RAM']);
    expect(norm(el.querySelector('p')!.textContent)).toBe('Core Ultra 5 · 16 GB RAM');
  });
});

describe('SpecTableComponent', () => {
  it('renders groups as tables with row headers, and spec lines as full-width cells', () => {
    const f = TestBed.createComponent(SpecTableComponent);
    f.componentRef.setInput('product', {
      brand: { name: 'Dell', slug: 'dell' },
      sku: 'AX-1004',
      warranty: null,
      spec_lines: ['1920 × 1080', '100 Hz'],
      spec_table: [],
    } as unknown as ProductDetail);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('h2')!.textContent).toBe('Технически характеристики');
    expect([...el.querySelectorAll('h3')].map((h) => h.textContent)).toEqual([
      'Общи',
      'Характеристики',
    ]);
    const th = [...el.querySelectorAll('th')];
    expect(th.every((h) => h.getAttribute('scope') === 'row')).toBe(true);
    expect(th.map((h) => h.textContent)).toEqual(['Марка', 'Продуктов код', 'Гаранция / срок']);
    const wide = [...el.querySelectorAll('td[colspan="2"]')].map((c) => c.textContent);
    expect(wide).toEqual(['1920 × 1080', '100 Hz']);
  });
});
