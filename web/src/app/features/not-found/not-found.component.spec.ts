import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotFoundComponent } from './not-found.component';

describe('NotFoundComponent', () => {
  it('sets the SSR response status to 404 when RESPONSE_INIT is provided', () => {
    const init: ResponseInit = { status: 200 };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: RESPONSE_INIT, useValue: init }],
    });
    TestBed.createComponent(NotFoundComponent);
    expect(init.status).toBe(404);
  });

  it('renders the texts and both buttons (and works without RESPONSE_INIT)', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NotFoundComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')!.textContent).toBe('Страницата не е намерена');
    expect(el.textContent).toContain('Адресът може да е грешен или страницата да е премахната.');
    expect(el.querySelector('.actions a[href="/"]')!.textContent).toContain(
      'Към началната страница',
    );
    expect(el.querySelector('a[href="/katalog"]')!.textContent).toContain('Към каталога');
  });
});
