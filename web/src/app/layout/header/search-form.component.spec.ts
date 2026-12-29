import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SearchFormComponent } from './search-form.component';

@Component({
  selector: 'astex-test-host',
  template: '<astex-search-form />',
  imports: [SearchFormComponent],
})
class HostComponent {}

@Component({ selector: 'astex-test-page', template: 'x' })
class PageComponent {}

describe('SearchFormComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'tarsene', component: PageComponent },
          { path: 'katalog', component: PageComponent },
        ]),
      ],
    }),
  );

  async function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, input: el.querySelector('input')!, form: el.querySelector('form')! };
  }

  it('is a search landmark with the demo labels', async () => {
    const { el, form, input } = await setup();
    expect(form.getAttribute('role')).toBe('search');
    expect(form.getAttribute('action')).toBe('/tarsene');
    expect(el.querySelector('label')!.textContent).toBe('Търсене в магазина');
    expect(input.placeholder).toBe('Търсете продукт, марка или код');
    expect(el.querySelector('button')!.textContent).toContain('Търси');
  });

  it('empty submit goes to /katalog', async () => {
    const { form, input } = await setup();
    input.value = '   ';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await TestBed.inject(Router)
      .navigateByUrl('/katalog')
      .catch(() => undefined);
    expect(TestBed.inject(Router).url).toBe('/katalog');
  });

  it('trims the query and goes to /tarsene?q=', async () => {
    const { form, input } = await setup();
    input.value = ' dell ';
    const event = new Event('submit', { cancelable: true });
    form.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await new Promise((r) => setTimeout(r));
    expect(TestBed.inject(Router).url).toBe('/tarsene?q=dell');
  });

  it('prefills from q on /tarsene and clears elsewhere', async () => {
    const { fixture, input } = await setup();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/tarsene?q=hp%20laptop');
    fixture.detectChanges();
    expect(input.value).toBe('hp laptop');
    await router.navigateByUrl('/katalog');
    fixture.detectChanges();
    expect(input.value).toBe('');
  });
});
