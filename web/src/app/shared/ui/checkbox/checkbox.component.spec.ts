import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CheckboxComponent } from './checkbox.component';

@Component({
  imports: [CheckboxComponent, ReactiveFormsModule],
  template: '<astex-checkbox [formControl]="terms">Приемам условията</astex-checkbox>',
})
class HostComponent {
  terms = new FormControl(false);
}

describe('CheckboxComponent', () => {
  it('syncs with the form control', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    expect(input.checked).toBe(false);

    input.click();
    expect(fixture.componentInstance.terms.value).toBe(true);

    fixture.componentInstance.terms.setValue(false);
    fixture.detectChanges();
    expect(input.checked).toBe(false);
  });
});
