import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PaginationComponent } from './pagination.component';

function setup(page: number, lastPage: number) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(PaginationComponent);
  fixture.componentRef.setInput('page', page);
  fixture.componentRef.setInput('lastPage', lastPage);
  fixture.componentRef.setInput('buildLink', (n: number) => ({
    path: '/katalog',
    queryParams: n > 1 ? { stranitsa: String(n) } : {},
  }));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PaginationComponent', () => {
  it('renders nothing for one page', () => {
    expect(setup(1, 1).querySelector('nav')).toBeNull();
  });

  it('renders real links: page 1 has no stranitsa, others do', () => {
    const el = setup(2, 3);
    const nav = el.querySelector('nav')!;
    expect(nav.getAttribute('aria-label')).toBe('Страници');
    const hrefs = [...nav.querySelectorAll('a')].map((a) => [
      a.textContent!.trim(),
      a.getAttribute('href'),
    ]);
    expect(hrefs).toEqual([
      ['Предишна', '/katalog'],
      ['1', '/katalog'],
      ['3', '/katalog?stranitsa=3'],
      ['Следваща', '/katalog?stranitsa=3'],
    ]);
  });

  it('marks the current page and disables "Предишна" on page 1', () => {
    const el = setup(1, 3);
    expect(el.querySelector('[aria-current="page"]')!.textContent).toBe('1');
    const prev = el.querySelector('.step')!;
    expect(prev.tagName).toBe('SPAN');
    expect(prev.getAttribute('aria-disabled')).toBe('true');
    expect(prev.textContent).toBe('Предишна');
  });

  it('disables "Следваща" on the last page', () => {
    const el = setup(3, 3);
    const steps = el.querySelectorAll('.step');
    expect(steps[1].tagName).toBe('SPAN');
    expect(steps[1].getAttribute('aria-disabled')).toBe('true');
  });

  it('shows gaps for long ranges', () => {
    const el = setup(5, 10);
    expect(el.querySelectorAll('.gap')).toHaveLength(2);
  });
});
