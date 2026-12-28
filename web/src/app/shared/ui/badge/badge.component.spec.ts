import { TestBed } from '@angular/core/testing';
import { BadgeComponent } from './badge.component';

describe('BadgeComponent', () => {
  it('is hidden at 0 and shows the count otherwise', () => {
    const fixture = TestBed.createComponent(BadgeComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('count', 0);
    fixture.detectChanges();
    expect(el.hidden).toBe(true);
    fixture.componentRef.setInput('count', 3);
    fixture.detectChanges();
    expect(el.hidden).toBe(false);
    expect(el.textContent).toBe('3');
  });
});
