import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductGridComponent } from './product-grid.component';
import { card } from './product.spec-helpers';

@Component({
  selector: 'astex-test-host',
  imports: [ProductGridComponent],
  template: `<astex-product-grid [cards]="cards"
    ><button id="reset">Изчисти</button></astex-product-grid
  >`,
})
class HostComponent {
  cards = [card({ id: 1 }), card({ id: 2 })];
}

describe('ProductGridComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  it('renders one card per product', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('astex-product-card').length).toBe(2);
    expect(fixture.nativeElement.querySelector('.empty')).toBeNull();
  });

  it('shows the empty state with the projected action', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.cards = [];
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.empty h2')!.textContent).toBe('Няма намерени продукти');
    expect(el.querySelector('.empty p')!.textContent).toBe(
      'Променете филтрите или потърсете друг продукт.',
    );
    expect(el.querySelector('.empty #reset')).not.toBeNull();
  });
});
