import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IconComponent } from '../shared/ui/icon/icon.component';
import { LogoComponent } from '../shared/ui/logo/logo.component';
import { ICONS } from '../shared/ui/icon/icons';
import { ButtonComponent } from '../shared/ui/button/button.component';
import { PanelComponent } from '../shared/ui/panel/panel.component';
import { NoticeComponent } from '../shared/ui/notice/notice.component';
import { EmptyStateComponent } from '../shared/ui/empty-state/empty-state.component';
import { BreadcrumbComponent } from '../shared/ui/breadcrumb/breadcrumb.component';
import { ChipComponent } from '../shared/ui/chip/chip.component';
import { BadgeComponent } from '../shared/ui/badge/badge.component';
import { ControlDirective, FieldComponent } from '../shared/ui/field/field.component';
import { CheckboxComponent } from '../shared/ui/checkbox/checkbox.component';
import { QtyStepperComponent } from '../shared/ui/qty-stepper/qty-stepper.component';
import { bgEmail } from '../shared/forms/validators';
import { firstError } from '../shared/forms/first-error';

/** Dev-only gallery of the shared UI components (route `/__ui`, registered only in dev mode). */
@Component({
  selector: 'astex-ui-gallery',
  imports: [
    ReactiveFormsModule,
    IconComponent,
    LogoComponent,
    ButtonComponent,
    PanelComponent,
    NoticeComponent,
    EmptyStateComponent,
    BreadcrumbComponent,
    ChipComponent,
    BadgeComponent,
    FieldComponent,
    ControlDirective,
    CheckboxComponent,
    QtyStepperComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="container">
      <h1>UI галерия (dev)</h1>

      <h2>Лого</h2>
      <astex-logo />

      <h2>Бутони</h2>
      <div class="row">
        <button astexBtn>Основен</button>
        <button astexBtn="secondary">Вторичен</button>
        <button astexBtn="dark">Тъмен</button>
        <button astexBtn="lime">Лайм</button>
        <button astexBtn="link">Линк</button>
        <button astexBtn disabled>Неактивен</button>
        <a astexBtn="secondary" href="#">Връзка-бутон</a>
      </div>

      <h2>Панел, известие</h2>
      <astex-panel>Съдържание в панел.</astex-panel>
      <div class="stack">
        <astex-notice
          >Информация: Окончателните цени се потвърждават с индивидуална оферта.</astex-notice
        >
        <astex-notice tone="success">Успех</astex-notice>
        <astex-notice tone="warning">Внимание</astex-notice>
        <astex-notice tone="danger">Грешка</astex-notice>
      </div>

      <h2>Празно състояние</h2>
      <astex-empty-state
        icon="heart"
        title="Нямате запазени продукти"
        text="Изберете сърцето до продукт, за да го запазите тук."
      >
        <a astexBtn href="#">Към каталога</a>
      </astex-empty-state>

      <h2>Пътечка</h2>
      <astex-breadcrumb
        [items]="[{ label: 'Лаптопи', link: '/katalog/laptopi' }, { label: 'Lenovo ThinkPad E16' }]"
      />

      <h2>Чипове и баджове</h2>
      <div class="row">
        @for (c of chips(); track c) {
          <astex-chip [value]="c" removable (remove)="removeChip(c)" />
        }
        <astex-chip value="В наличност" tone="success" />
        <astex-chip value="По заявка" tone="warning" />
        <astex-chip value="Архивиран" tone="muted" />
        <astex-chip value="−15%" tone="accent" />
        <astex-chip value="Нов" tone="lime" />
        <span class="badge-host"
          ><astex-icon name="cart" [size]="28" /><astex-badge [count]="3"
        /></span>
        <span class="badge-host"
          ><astex-icon name="heart" [size]="28" /><astex-badge [count]="0"
        /></span>
      </div>

      <h2>Форма</h2>
      <astex-panel>
        <form class="form" [formGroup]="form" (ngSubmit)="form.markAllAsTouched()">
          <astex-field label="Имейл" hint="Ще го ползваме само за връзка с вас">
            <input astexControl type="email" formControlName="email" />
          </astex-field>
          <astex-field label="Съобщение" [optional]="true">
            <textarea astexControl formControlName="message"></textarea>
          </astex-field>
          <astex-field label="Тема">
            <select astexControl formControlName="subject">
              <option value="">Изберете</option>
              <option value="products">Продукти</option>
            </select>
          </astex-field>
          <astex-checkbox
            formControlName="terms"
            [invalid]="form.controls.terms.touched && form.controls.terms.invalid"
          >
            Приемам <a href="#">общите условия</a>
          </astex-checkbox>
          @if (form.controls.terms.touched && form.controls.terms.invalid) {
            <small class="err" role="alert">{{ termsError() }}</small>
          }
          <button astexBtn type="submit">Изпрати</button>
        </form>
      </astex-panel>

      <h2>Количество</h2>
      <div class="row">
        <astex-qty-stepper [value]="qty()" (quantityChange)="qty.set($event)" />
        <astex-qty-stepper
          [value]="qty2()"
          removeAtMin
          compact
          (quantityChange)="qty2.set($event)"
          (remove)="qty2.set(1)"
        />
      </div>

      <h2>Икони</h2>
      <ul class="icons">
        @for (name of iconNames; track name) {
          <li>
            <astex-icon [name]="name" [size]="28" />
            <span>{{ name }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .stack,
    .form {
      display: grid;
      gap: 12px;
      margin-block: 12px;
    }
    .form {
      max-width: 480px;
    }
    .err {
      color: var(--danger);
      font-weight: 600;
    }
    .badge-host {
      position: relative;
      display: inline-flex;
    }
    .icons {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 12px;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    li span {
      font-size: 13px;
      color: var(--muted);
    }
  `,
})
export class UiGalleryComponent {
  protected readonly iconNames = Object.keys(ICONS);
  protected readonly chips = signal(['Dell', 'HP', '500–999 €']);
  protected readonly qty = signal(1);
  protected readonly qty2 = signal(2);

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, bgEmail] }),
    message: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(20)] }),
    subject: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    terms: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });

  protected termsError(): string {
    return firstError(this.form.controls.terms, 'Общи условия');
  }

  protected removeChip(chip: string): void {
    this.chips.update((c) => c.filter((x) => x !== chip));
  }
}
