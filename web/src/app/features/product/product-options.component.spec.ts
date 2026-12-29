import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { VatModeService } from '../../core/vat-mode.service';
import { ProductOptionsComponent, defaultChoiceIds } from './product-options.component';
import { OptionGroup } from './product.model';

const GROUPS: OptionGroup[] = [
  {
    id: 1,
    label: 'Памет (RAM)',
    choices: [
      { id: 1, label: '16 GB', extra: { ex_vat: 0, inc_vat: 0 } },
      { id: 2, label: '32 GB', extra: { ex_vat: 7000, inc_vat: 8400 } },
    ],
  },
  {
    id: 2,
    label: 'Диск',
    choices: [
      { id: 3, label: '512 GB SSD', extra: { ex_vat: 0, inc_vat: 0 } },
      { id: 4, label: '1 TB SSD', extra: { ex_vat: 6000, inc_vat: 7200 } },
    ],
  },
];

@Component({
  imports: [ProductOptionsComponent],
  template: `<astex-product-options [options]="groups" (selectionChange)="emitted.push($event)" />`,
})
class HostComponent {
  groups = GROUPS;
  emitted: number[][] = [];
}

function setup(groups = GROUPS) {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.groups = groups;
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    host: fixture.componentInstance,
    el,
    buttons: () => [...el.querySelectorAll<HTMLButtonElement>('button')],
    pressed: () =>
      [...el.querySelectorAll<HTMLButtonElement>('button')]
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.childNodes[0].textContent!.trim()),
  };
}

describe('ProductOptionsComponent', () => {
  afterEach(() => (document.cookie = 'astex_vat=0; Path=/'));

  it('selects the first choice of every group by default', () => {
    const { pressed, el } = setup();
    expect(pressed()).toEqual(['16 GB', '512 GB SSD']);
    expect([...el.querySelectorAll('legend')].map((l) => l.textContent)).toEqual([
      'Памет (RAM)',
      'Диск',
    ]);
  });

  it('changes the pressed choice and emits the ids in group order', () => {
    const { fixture, host, buttons, pressed } = setup();
    buttons()[1].click();
    fixture.detectChanges();
    expect(pressed()).toEqual(['32 GB', '512 GB SSD']);
    buttons()[3].click();
    fixture.detectChanges();
    expect(pressed()).toEqual(['32 GB', '1 TB SSD']);
    expect(host.emitted).toEqual([
      [2, 3],
      [2, 4],
    ]);
  });

  it('shows the surcharge with the VAT mode and none for zero extras', () => {
    const { fixture, el } = setup();
    const extras = () => [...el.querySelectorAll('small')].map((s) => s.textContent);
    expect(extras()).toEqual(['+70,00 €', '+60,00 €']);
    TestBed.inject(VatModeService).toggle(true);
    fixture.detectChanges();
    expect(extras()).toEqual(['+84,00 €', '+72,00 €']);
  });

  it('renders no fieldsets for a product without options', () => {
    const { el } = setup([]);
    expect(el.querySelector('fieldset')).toBeNull();
  });

  it('defaultChoiceIds picks the first choice per group', () => {
    expect(defaultChoiceIds(GROUPS)).toEqual([1, 3]);
    expect(defaultChoiceIds([])).toEqual([]);
  });
});
