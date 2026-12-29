import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ShellComponent } from './shell.component';

@Component({ template: 'page' })
class PageComponent {}

const routes = [
  { path: 'plain', component: PageComponent },
  { path: 'cart', component: PageComponent, data: { hideNewsletter: true } },
  {
    path: 'profil',
    data: { hideNewsletter: true },
    children: [{ path: 'danni', component: PageComponent }],
  },
];

describe('ShellComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  async function render(url: string) {
    const fixture = TestBed.createComponent(ShellComponent);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('has the main landmark, top bar, footer and toast outlet', async () => {
    const el = await render('/plain');
    expect(el.querySelector('main#main-content')!.getAttribute('tabindex')).toBe('-1');
    expect(el.querySelector('astex-top-bar')).not.toBeNull();
    expect(el.querySelector('astex-footer')).not.toBeNull();
    expect(el.querySelector('astex-toast-outlet')).not.toBeNull();
  });

  it('shows the newsletter slot by default', async () => {
    expect((await render('/plain')).querySelector('[data-slot="newsletter"]')).not.toBeNull();
  });

  it('hides the newsletter on routes with hideNewsletter', async () => {
    expect((await render('/cart')).querySelector('[data-slot="newsletter"]')).toBeNull();
  });

  it('inherits hideNewsletter from a parent route', async () => {
    expect((await render('/profil/danni')).querySelector('[data-slot="newsletter"]')).toBeNull();
  });
});
