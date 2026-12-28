import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows one toast at a time: a new one replaces the old one', () => {
    const toast = TestBed.inject(ToastService);
    toast.show('Първо');
    toast.show('Второ');
    expect(toast.message()).toBe('Второ');
  });

  it('dismisses after 3 seconds', () => {
    const toast = TestBed.inject(ToastService);
    toast.show('Добавено в любими');
    vi.advanceTimersByTime(2999);
    expect(toast.message()).toBe('Добавено в любими');
    vi.advanceTimersByTime(1);
    expect(toast.message()).toBeNull();
  });

  it('a replacing toast restarts the timer', () => {
    const toast = TestBed.inject(ToastService);
    toast.show('A');
    vi.advanceTimersByTime(2000);
    toast.show('B');
    vi.advanceTimersByTime(2000);
    expect(toast.message()).toBe('B');
    vi.advanceTimersByTime(1000);
    expect(toast.message()).toBeNull();
  });
});
