import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BreadcrumbComponent } from './breadcrumb.component';

describe('BreadcrumbComponent', () => {
  it('renders Начало › … › current with aria-current on the last item', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(BreadcrumbComponent);
    fixture.componentRef.setInput('items', [
      { label: 'Лаптопи', link: '/katalog/laptopi' },
      { label: 'Lenovo' },
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('nav')!.getAttribute('aria-label')).toBe('Навигационна пътечка');
    expect(el.textContent!.replace(/\s+/g, ' ').trim()).toBe('Начало›Лаптопи›Lenovo');
    const links = el.querySelectorAll('a');
    expect(links.length).toBe(2);
    expect(links[1].getAttribute('href')).toBe('/katalog/laptopi');
    const current = el.querySelector('[aria-current="page"]')!;
    expect(current.textContent!.trim()).toBe('Lenovo');
    expect(el.querySelectorAll('[aria-hidden="true"]').length).toBe(2);
  });
});
