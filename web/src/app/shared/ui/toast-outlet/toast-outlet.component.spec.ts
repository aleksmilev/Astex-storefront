import { TestBed } from '@angular/core/testing';
import { ToastService } from '../../../core/toast/toast.service';
import { ToastOutletComponent } from './toast-outlet.component';

describe('ToastOutletComponent', () => {
  it('has a polite status region and renders the current toast', () => {
    const fixture = TestBed.createComponent(ToastOutletComponent);
    const el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    const region = el.querySelector('[role="status"]')!;
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(el.querySelector('.toast')).toBeNull();

    TestBed.inject(ToastService).show('Продуктът е добавен');
    fixture.detectChanges();
    expect(el.querySelector('.toast')!.textContent).toBe('Продуктът е добавен');
    TestBed.inject(ToastService).dismiss();
  });
});
