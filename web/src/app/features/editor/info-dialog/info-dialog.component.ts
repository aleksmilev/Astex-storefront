import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { InfoApi } from '../../info/info.api';
import { EditorApi, RawInfoPage } from '../editor-api.service';
import { EditorDialogComponent } from '../ui/editor-dialog.component';
import { validateField } from '../validate-field';
import { sanitizeInfoHtml } from './info-sanitizer';

export const MAX_SECTIONS = 20;
const HTML_HINT =
  'Позволени: p, a, ul, ol, li, strong, em, br, h3, table, details, summary. Останалото се премахва при запазване.';

type SectionForm = FormGroup<{ heading: FormControl<string>; html: FormControl<string> }>;

/**
 * Edits an info page in place (demo `editInfo`): title, lead and a list of sections that can be reordered,
 * removed and added, each with a live preview cleaned like the server cleans it. Rich blocks that Angular renders
 * (contact grid and form, buttons) are not part of the editable HTML.
 */
@Component({
  selector: 'astex-info-dialog',
  imports: [
    ReactiveFormsModule,
    FieldComponent,
    ControlDirective,
    IconComponent,
    EditorDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-editor-dialog
      [title]="'Страница: ' + page().title"
      [wide]="true"
      [dirty]="dirty()"
      [busy]="busy()"
      [error]="error()"
      (save)="save()"
      (closed)="closed.emit()"
    >
      <astex-field label="Заглавие">
        <input
          astexControl
          type="text"
          name="title"
          maxlength="120"
          [formControl]="form.controls.title"
        />
      </astex-field>
      <astex-field label="Въведение">
        <textarea
          astexControl
          name="lead"
          rows="2"
          maxlength="600"
          [formControl]="form.controls.lead"
        ></textarea>
      </astex-field>

      @for (section of form.controls.sections.controls; track section; let i = $index) {
        <section class="card">
          <div class="card-head">
            <h4>Раздел {{ i + 1 }}</h4>
            <div class="actions">
              <button
                type="button"
                class="icon"
                aria-label="Нагоре"
                title="Нагоре"
                [disabled]="i === 0"
                (click)="move(i, -1)"
              >
                <astex-icon name="up" [size]="16" />
              </button>
              <button
                type="button"
                class="icon"
                aria-label="Надолу"
                title="Надолу"
                [disabled]="i === form.controls.sections.length - 1"
                (click)="move(i, 1)"
              >
                <astex-icon name="down" [size]="16" />
              </button>
              <button
                type="button"
                class="icon danger"
                aria-label="Премахни раздела"
                title="Премахни раздела"
                (click)="remove(i)"
              >
                <astex-icon name="trash" [size]="16" />
              </button>
            </div>
          </div>
          <astex-field label="Заглавие на раздела">
            <input
              astexControl
              type="text"
              maxlength="160"
              [attr.name]="'sections.' + i + '.heading'"
              [formControl]="section.controls.heading"
            />
          </astex-field>
          <astex-field label="Съдържание" [hint]="hint">
            <textarea
              astexControl
              rows="6"
              maxlength="12000"
              [attr.name]="'sections.' + i + '.html'"
              [attr.aria-label]="'Съдържание на раздел ' + (i + 1)"
              [formControl]="section.controls.html"
            ></textarea>
          </astex-field>
          <p class="preview-label">Преглед:</p>
          <div class="preview" [innerHTML]="preview(i)"></div>
        </section>
      }
      <button type="button" class="add" (click)="add()">
        <astex-icon name="plus" [size]="16" />Добави раздел
      </button>
    </astex-editor-dialog>
  `,
  styles: `
    astex-field {
      margin: 10px 0;
    }
    .card {
      margin: 14px 0;
      padding: 12px 14px;
      border: 1px solid var(--line, #dce1e8);
      border-radius: 6px;
      background: var(--bg, #f7f8fa);
    }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    h4 {
      margin: 0;
      font-size: 16px;
    }
    .actions {
      display: flex;
      gap: 6px;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid #b9c1cd;
      border-radius: 6px;
      background: #fff;
      color: var(--ink, #191826);
      font: 700 14px var(--font-body, system-ui, sans-serif);
      cursor: pointer;
    }
    button.icon {
      width: 44px;
      padding: 0;
      justify-content: center;
    }
    button.danger {
      border-color: var(--danger, #9e2536);
      color: var(--danger, #9e2536);
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    button:focus-visible {
      outline: 3px solid #937ff2;
      outline-offset: 3px;
    }
    .preview-label {
      margin: 8px 0 4px;
      font-weight: 600;
      font-size: 14px;
      color: var(--muted, #505b6c);
    }
    .preview {
      padding: 10px 12px;
      border: 1px solid var(--line, #dce1e8);
      border-radius: 6px;
      background: #fff;
      overflow-wrap: anywhere;
    }
  `,
})
export class InfoDialogComponent {
  readonly page = input.required<RawInfoPage>();
  readonly closed = output<void>();

  protected readonly hint = HTML_HINT;
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    lead: new FormControl('', { nonNullable: true }),
    sections: new FormArray<SectionForm>([]),
  });

  /** Bumped on every change (including reorder, add, remove) so computed values re-run. */
  private readonly tick = signal(0);
  private initial = '';

  private readonly api = inject(EditorApi);
  private readonly info = inject(InfoApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild.required(EditorDialogComponent);

  protected readonly dirty = computed(() => {
    this.tick();
    return JSON.stringify(this.form.getRawValue()) !== this.initial;
  });

  /** Fills the form from `page`; call before the first render (the service does). */
  init(): void {
    const page = this.page();
    this.form.controls.title.setValue(page.title);
    this.form.controls.lead.setValue(page.lead);
    for (const s of page.sections) {
      this.form.controls.sections.push(this.sectionForm(s.heading, s.html));
    }
    this.initial = JSON.stringify(this.form.getRawValue());
    this.form.valueChanges.subscribe(() => this.tick.update((n) => n + 1));
  }

  open(): void {
    this.dialog().open();
  }

  protected preview(index: number): SafeHtml {
    this.tick();
    const html = this.form.controls.sections.at(index)?.controls.html.value ?? '';
    // DOMPurify has just cleaned this markup to the server allow-list, so it is safe to render as is. Angular's
    // own sanitizer would only strip it further and does not know `details` handling the way the storefront does.
    return this.sanitizer.bypassSecurityTrustHtml(sanitizeInfoHtml(html));
  }

  protected add(): void {
    if (this.form.controls.sections.length >= MAX_SECTIONS) {
      this.error.set('Най-много 20 раздела.');
      return;
    }
    this.error.set('');
    this.form.controls.sections.push(this.sectionForm('', '<p></p>'));
    this.touch();
  }

  protected remove(index: number): void {
    this.form.controls.sections.removeAt(index);
    this.touch();
  }

  protected move(index: number, by: -1 | 1): void {
    const sections = this.form.controls.sections;
    const target = index + by;
    if (target < 0 || target >= sections.length) return;
    const control = sections.at(index);
    sections.removeAt(index);
    sections.insert(target, control);
    this.touch();
  }

  protected async save(): Promise<void> {
    this.error.set('');
    const value = this.form.getRawValue();

    const problem = this.firstProblem(value);
    if (problem) {
      this.fail(problem.message, problem.name);
      return;
    }

    this.busy.set(true);
    try {
      await firstValueFrom(
        this.api.saveInfoPage(this.page().slug, {
          title: value.title.trim(),
          lead: value.lead.trim(),
          sections: value.sections.map((s) => ({ heading: s.heading.trim(), html: s.html })),
        }),
      );
      await this.reloadPage();
      this.toast.show('Промените са запазени.');
      this.dialog().close();
    } catch (e) {
      const error = e as ApiError;
      const first = Object.entries(error.errors ?? {})[0];
      this.fail(first?.[1]?.[0] ?? error.message, first?.[0]);
    } finally {
      this.busy.set(false);
    }
  }

  private firstProblem(value: ReturnType<typeof this.form.getRawValue>): {
    message: string;
    name?: string;
  } | null {
    const title = validateField({ label: 'Заглавие', max: 120 }, value.title);
    if (title) return { message: title, name: 'title' };
    const lead = validateField({ label: 'Въведение', max: 600 }, value.lead);
    if (lead) return { message: lead, name: 'lead' };
    if (value.sections.length === 0) return { message: 'Добавете поне един раздел.' };
    if (value.sections.length > MAX_SECTIONS) return { message: 'Най-много 20 раздела.' };

    for (const [i, s] of value.sections.entries()) {
      const heading = validateField({ label: 'Заглавие на раздела', max: 160 }, s.heading);
      if (heading) return { message: heading, name: `sections.${i}.heading` };
      const html = validateField({ label: 'Съдържание', max: 12000 }, s.html);
      if (html) return { message: html, name: `sections.${i}.html` };
    }
    return null;
  }

  /** Fetches the page again (skipping the HTTP cache) and re-runs the route resolvers, keeping the scroll position. */
  private async reloadPage(): Promise<void> {
    const view = this.document.defaultView;
    const y = view?.scrollY ?? 0;
    this.info.bustCache();
    await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
    view?.requestAnimationFrame(() => view.scrollTo(0, y));
  }

  private sectionForm(heading: string, html: string): SectionForm {
    return new FormGroup({
      heading: new FormControl(heading, { nonNullable: true }),
      html: new FormControl(html, { nonNullable: true }),
    });
  }

  private touch(): void {
    this.form.markAsDirty();
    this.tick.update((n) => n + 1);
  }

  private fail(message: string, name?: string): void {
    this.error.set(message);
    if (name) {
      this.host.nativeElement.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)?.focus();
    }
  }
}
