import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiError } from '../../core/api/api.service';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { SeoService } from '../../core/seo/seo.service';
import { ContentStore } from '../../data/content.store';
import { WebsitesPage } from './websites-page.component';

function setup() {
  const submitWebsite = vi.fn();
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: InquiryApi, useValue: { submitWebsite } },
      {
        provide: SeoService,
        useValue: { set: vi.fn(), setJsonLd: vi.fn(), origin: () => 'https://astex.example' },
      },
      {
        provide: ContentStore,
        useValue: {
          text: (key: string) =>
            signal(key === 'shared.phone' ? '+359 2 000 00 00' : 'office@astex.example'),
        },
      },
    ],
  });
  const f = TestBed.createComponent(WebsitesPage);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, submitWebsite, scrollIntoView };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
}

const fill = (el: HTMLElement) => {
  type(el, '[formcontrolname=name]', 'Иван Петров');
  type(el, '[formcontrolname=email]', 'ivan@example.com');
  type(el, '[formcontrolname=message]', 'Искаме нов сайт');
};

const send = async (
  f: { detectChanges(): void; whenStable(): Promise<unknown> },
  el: HTMLElement,
) => {
  el.querySelector<HTMLFormElement>('#website-form')!.dispatchEvent(new Event('submit'));
  await f.whenStable();
  f.detectChanges();
};

describe('WebsitesPage', () => {
  it('renders the three packages with prices, four steps and the contact details', () => {
    const { el } = setup();
    expect([...el.querySelectorAll('.card .name')].map((n) => n.textContent)).toEqual([
      'Визитка',
      'Фирмен сайт',
      'Онлайн магазин',
    ]);
    expect([...el.querySelectorAll('.price')].map((n) => n.textContent)).toEqual([
      'от 390 € без ДДС',
      'от 890 € без ДДС',
      'от 1 690 € без ДДС',
    ]);
    expect(el.querySelectorAll('.step').length).toBe(4);
    expect(el.querySelector('astex-breadcrumb a[href="/info/uslugi-i-poddrazhka"]')).not.toBeNull();
    expect(el.querySelector('.intro')!.textContent).toContain('+359 2 000 00 00');
  });

  it('a package button preselects the type, scrolls to the form and focuses the first empty field', () => {
    const { f, el, scrollIntoView } = setup();
    document.body.append(el);
    el.querySelectorAll<HTMLAnchorElement>('.card .cta')[2].click();
    f.detectChanges();
    expect(el.querySelector<HTMLSelectElement>('select')!.value).toBe('shop');
    expect(scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(el.querySelector('[formcontrolname=name]'));
    el.remove();
  });

  it('does not send an invalid form and shows errors', async () => {
    const { f, el, submitWebsite } = setup();
    await send(f, el);
    expect(submitWebsite).not.toHaveBeenCalled();
    expect(el.querySelectorAll('astex-field .error').length).toBeGreaterThan(0);
  });

  it('sends site_type, then resets with the type back to «Фирмен сайт» and shows the status', async () => {
    const { f, el, submitWebsite } = setup();
    submitWebsite.mockResolvedValue({ number: 'RQ-1', kind: 'website' });
    fill(el);
    type(el, 'select', 'shop');
    await send(f, el);

    expect(submitWebsite.mock.calls[0][0]).toMatchObject({
      site_type: 'shop',
      email: 'ivan@example.com',
      phone: '',
      website: '',
    });
    expect(el.querySelector<HTMLSelectElement>('select')!.value).toBe('site');
    expect(el.querySelector<HTMLInputElement>('[formcontrolname=name]')!.value).toBe('');
    expect(el.querySelector('#website-status')!.textContent!.trim()).toBe(
      'Запитването е прието. Ще се свържем с вас.',
    );
  });

  it('maps 422 onto the field and shows 429 in the status line', async () => {
    const { f, el, submitWebsite } = setup();
    fill(el);
    submitWebsite.mockRejectedValueOnce(
      new ApiError(422, 'x', { email: ['Имейлът е невалиден.'] }),
    );
    await send(f, el);
    expect(el.textContent).toContain('Имейлът е невалиден.');

    type(el, '[formcontrolname=email]', 'ivan2@example.com');
    submitWebsite.mockRejectedValueOnce(
      new ApiError(429, 'Твърде много опити. Опитайте отново по-късно.'),
    );
    await send(f, el);
    expect(el.querySelector('#website-status')!.textContent).toContain('Твърде много опити');
  });
});
