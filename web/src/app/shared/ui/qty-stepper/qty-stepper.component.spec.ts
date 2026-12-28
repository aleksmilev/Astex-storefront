import { TestBed } from '@angular/core/testing';
import { QtyStepperComponent } from './qty-stepper.component';

function setup(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(QtyStepperComponent);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const [minus, plus] = Array.from(el.querySelectorAll('button'));
  const changes: number[] = [];
  let removed = 0;
  fixture.componentInstance.quantityChange.subscribe((n) => changes.push(n));
  fixture.componentInstance.remove.subscribe(() => removed++);
  return { fixture, el, minus, plus, changes, removed: () => removed };
}

describe('QtyStepperComponent', () => {
  it('has Bulgarian aria labels and shows the value', () => {
    const { el, minus, plus } = setup({ value: 3 });
    expect(minus.getAttribute('aria-label')).toBe('Намали количеството');
    expect(plus.getAttribute('aria-label')).toBe('Увеличи количеството');
    expect(el.querySelector('strong')!.textContent).toBe('3');
  });

  it('emits the new quantity', () => {
    const { minus, plus, changes } = setup({ value: 3 });
    plus.click();
    minus.click();
    expect(changes).toEqual([4, 2]);
  });

  it('cart mode: "−" is disabled at the minimum', () => {
    const { minus, changes, removed } = setup({ value: 1 });
    expect(minus.disabled).toBe(true);
    minus.click();
    expect(changes).toEqual([]);
    expect(removed()).toBe(0);
  });

  it('mini cart mode: "−" at the minimum emits remove', () => {
    const { minus, changes, removed } = setup({ value: 1, removeAtMin: true });
    expect(minus.disabled).toBe(false);
    minus.click();
    expect(removed()).toBe(1);
    expect(changes).toEqual([]);
  });

  it('respects min and max', () => {
    const { plus, minus, changes } = setup({ value: 999 });
    expect(plus.disabled).toBe(true);
    plus.click();
    expect(changes).toEqual([]);
    const two = setup({ value: 2, min: 2 });
    expect(two.minus.disabled).toBe(true);
    void minus;
  });
});
