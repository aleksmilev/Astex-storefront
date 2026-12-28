import { TestBed } from '@angular/core/testing';
import { ChipComponent } from './chip.component';

describe('ChipComponent', () => {
  it('removable chip is a labelled button that emits remove', () => {
    const fixture = TestBed.createComponent(ChipComponent);
    fixture.componentRef.setInput('value', 'Dell');
    fixture.componentRef.setInput('removable', true);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Премахни филтър Dell');
    expect(button.textContent!.trim()).toBe('Dell ×');

    let removed = 0;
    fixture.componentInstance.remove.subscribe(() => removed++);
    button.click();
    expect(removed).toBe(1);
  });

  it('status chip is plain text with a tone', () => {
    const fixture = TestBed.createComponent(ChipComponent);
    fixture.componentRef.setInput('value', 'В наличност');
    fixture.componentRef.setInput('tone', 'success');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('button')).toBeNull();
    expect(el.textContent!.trim()).toBe('В наличност');
    expect(el.getAttribute('data-tone')).toBe('success');
  });
});
