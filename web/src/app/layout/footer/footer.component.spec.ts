import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ContentStore } from '../../data/content.store';
import { SofiaClock } from '../../core/format/sofia-clock';
import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
  it('renders the company data from the content store and the link columns', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(ContentStore).apply({
      texts: {
        'shared.brand': 'ASTEX',
        'shared.company': 'Астекс Технолоджис ЕООД',
        'shared.eik': '123456789',
        'shared.address': 'София, ул. Тест 1',
        'shared.phone': '+359 2 111 11 11',
        'shared.email': 'a@b.bg',
        'shared.note': 'Бележка',
      },
      images: {},
    });
    const fixture = TestBed.createComponent(FooterComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const group = el.querySelector('[data-cms-group="shared.footer"]')!;
    expect(group.textContent).toContain('ЕИК 123456789');
    expect(group.textContent).toContain('София, ул. Тест 1');
    expect(group.textContent).toContain('+359 2 111 11 11');
    expect(el.querySelectorAll('nav.column').length).toBe(4);
    expect(el.querySelector('a[href="/info/kontakti"]')).not.toBeNull();
    expect(el.querySelector('.copyright')!.textContent).toBe(
      `© ${SofiaClock.year()} Астекс Технолоджис ЕООД`,
    );
    expect(el.textContent).toContain('Цени в EUR (€)');
    expect(el.textContent).toContain('Бележка');
  });
});
