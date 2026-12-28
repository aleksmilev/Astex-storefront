import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PopoverComponent } from './popover.component';

@Component({
  imports: [PopoverComponent],
  template: `
    <button #anchor id="anchor" type="button">Количка</button>
    <button id="elsewhere" type="button">Другаде</button>
    <astex-popover
      [anchor]="anchor"
      [open]="open()"
      title="Вашата количка"
      subtitle="2 продукта"
      (closed)="onClosed($event)"
    >
      <button id="inside" type="button">Вътре</button>
    </astex-popover>
  `,
})
class HostComponent {
  open = signal(false);
  closes: { restoreFocus: boolean }[] = [];
  onClosed(e: { restoreFocus: boolean }) {
    this.closes.push(e);
    this.open.set(false);
  }
}

async function setup() {
  const fixture = TestBed.createComponent(HostComponent);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  const q = (s: string) => fixture.nativeElement.querySelector(s) as HTMLElement | null;
  const openIt = async () => {
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, q, openIt, host: fixture.componentInstance };
}

describe('PopoverComponent', () => {
  it('opens as a labelled non-modal dialog, marks the anchor expanded and takes focus', async () => {
    const { q, openIt } = await setup();
    expect(q('[role="dialog"]')).toBeNull();
    await openIt();
    const dialog = q('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('false');
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')!.id);
    expect(dialog.querySelector('h2')!.textContent).toBe('Вашата количка');
    expect(q('#anchor')!.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(dialog);
    expect(dialog.querySelector('button.close')!.getAttribute('aria-label')).toBe('Затвори');
  });

  it('Esc closes and restores focus to the anchor', async () => {
    const { fixture, q, openIt, host } = await setup();
    await openIt();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(host.closes).toEqual([{ restoreFocus: true }]);
    expect(q('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(q('#anchor'));
    expect(q('#anchor')!.getAttribute('aria-expanded')).toBe('false');
  });

  it('the × button closes and restores focus', async () => {
    const { fixture, q, openIt, host } = await setup();
    await openIt();
    (q('button.close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(host.closes).toEqual([{ restoreFocus: true }]);
    expect(document.activeElement).toBe(q('#anchor'));
  });

  it('an outside click closes without moving focus; clicks inside and on the anchor do not close', async () => {
    const { fixture, q, openIt, host } = await setup();
    await openIt();
    q('#inside')!.click();
    q('#anchor')!.click();
    expect(host.closes).toEqual([]);

    q('#elsewhere')!.click();
    fixture.detectChanges();
    expect(host.closes).toEqual([{ restoreFocus: false }]);
    expect(q('[role="dialog"]')).toBeNull();
  });
});
