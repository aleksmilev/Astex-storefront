import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DialogComponent } from './dialog.component';

@Component({
  imports: [DialogComponent],
  template: `
    <button id="opener" type="button" (click)="dlg.open()">Изтрий</button>
    <astex-dialog
      #dlg
      title="Изтриване"
      text="Сигурни ли сте?"
      confirmLabel="Изтрий"
      (confirmed)="log.push('ok')"
      (cancelled)="log.push('no')"
    />
  `,
})
class HostComponent {
  dlg = viewChild.required<DialogComponent>('dlg');
  log: string[] = [];
}

// jsdom has no showModal/close for <dialog>; emulate the `open` attribute.
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto['showModal'] ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto['close'] ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

function setup() {
  const fixture = TestBed.createComponent(HostComponent);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const opener = el.querySelector('#opener') as HTMLButtonElement;
  opener.focus();
  opener.click();
  fixture.detectChanges();
  return { fixture, el, opener, dialog: el.querySelector('dialog')! };
}

describe('DialogComponent', () => {
  it('opens modally with title and text', () => {
    const { dialog } = setup();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('h2')!.textContent).toBe('Изтриване');
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')!.id);
  });

  it('confirm emits confirmed, closes and returns focus to the opener', () => {
    const { fixture, el, opener, dialog } = setup();
    (el.querySelector('.confirm') as HTMLButtonElement).click();
    expect(fixture.componentInstance.log).toEqual(['ok']);
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('cancel button and Esc emit cancelled', () => {
    const { fixture, el, dialog } = setup();
    (el.querySelector('.cancel') as HTMLButtonElement).click();
    expect(el.querySelector('.cancel')!.textContent!.trim()).toBe('Отказ');
    fixture.componentInstance.dlg().open();
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(fixture.componentInstance.log).toEqual(['no', 'no']);
  });
});
