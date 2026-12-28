import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ControlDirective, FieldComponent } from './field.component';

@Component({
  imports: [FieldComponent, ControlDirective, ReactiveFormsModule],
  template: `
    <astex-field label="Имейл" hint="Ще го ползваме за потвърждение" [optional]="optional()">
      <input astexControl [formControl]="email" type="email" />
    </astex-field>
  `,
})
class HostComponent {
  optional = signal(false);
  email = new FormControl('', [Validators.required]);
}

describe('FieldComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, input: el.querySelector('input')! };
  }

  it('links label, control and hint', () => {
    const { el, input } = setup();
    expect(el.querySelector('label')!.getAttribute('for')).toBe(input.id);
    expect(input.getAttribute('aria-describedby')).toBe(el.querySelector('.hint')!.id);
    expect(el.querySelector('.error')).toBeNull();
  });

  it('shows the error only after the control is touched, with role=alert and aria-invalid', () => {
    const { fixture, el, input } = setup();
    expect(el.querySelector('.error')).toBeNull();

    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    const error = el.querySelector('.error')!;
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent).toBe('Попълнете „Имейл“.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain(error.id);

    fixture.componentInstance.email.setValue('a@b.c');
    fixture.detectChanges();
    expect(el.querySelector('.error')).toBeNull();
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('adds "(по избор)" to optional fields', () => {
    const { fixture, el } = setup();
    fixture.componentInstance.optional.set(true);
    fixture.detectChanges();
    expect(el.querySelector('label')!.textContent).toContain('(по избор)');
  });
});
