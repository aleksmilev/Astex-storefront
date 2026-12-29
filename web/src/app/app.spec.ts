import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  it('renders the skip link first, then the shell with the main landmark', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.firstElementChild!.tagName).toBe('ASTEX-SKIP-LINK');
    const main = el.querySelector('main#main-content')!;
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(el.querySelector('astex-toast-outlet')).not.toBeNull();
  });
});
