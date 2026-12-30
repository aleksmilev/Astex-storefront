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
  viewChildren,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { ContentStore } from '../../../data/content.store';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { EditorApi } from '../editor-api.service';
import { RegistryField, RegistryGroup } from '../editor-registry.model';
import { ImagePickerComponent, PickedImage } from '../image-picker/image-picker.component';
import { EditorConfirmService } from '../ui/editor-confirm.service';
import { EditorDialogComponent } from '../ui/editor-dialog.component';
import { validateField } from '../validate-field';

const isField = (f: RegistryGroup['fields'][number]): f is RegistryField => 'key' in f;

/**
 * Edits one registry group in place (demo `editGroup`): a control per field with its current effective value,
 * an image picker per image slot, validation with the demo messages, a diff-only save, the replace-image
 * confirmation, and «Върни по подразбиране» when the group has overrides.
 */
@Component({
  selector: 'astex-group-dialog',
  imports: [
    ReactiveFormsModule,
    FieldComponent,
    ControlDirective,
    ImagePickerComponent,
    EditorDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-editor-dialog
      [title]="group().title"
      [wide]="group().images.length > 0"
      [dirty]="dirty()"
      [busy]="busy()"
      [locked]="uploading() > 0"
      [error]="error()"
      (save)="save()"
      (closed)="closed.emit()"
    >
      @for (f of group().fields; track $index) {
        @if (isHeading(f)) {
          <h3>{{ f.heading }}</h3>
        } @else {
          <astex-field [label]="f.label">
            @if (f.type === 'long') {
              <textarea
                astexControl
                [formControl]="controls[f.key]"
                [attr.name]="f.key"
                [rows]="f.max > 200 ? 4 : 2"
                [maxLength]="f.max"
              ></textarea>
            } @else {
              <input
                astexControl
                [formControl]="controls[f.key]"
                [attr.name]="f.key"
                [type]="f.type === 'tel' ? 'tel' : f.type === 'email' ? 'email' : 'text'"
                [maxLength]="f.max"
              />
            }
          </astex-field>
        }
      }
      @for (image of group().images; track image.key) {
        <astex-image-picker
          #picker
          [label]="image.label"
          [value]="images()[image.key]"
          (valueChange)="setImage(image.key, $event)"
          (busy)="uploadBusy($event)"
        />
      }
      @if (group().overridden) {
        <button editorFoot type="button" class="reset" (click)="reset()" [disabled]="busy()">
          Върни по подразбиране
        </button>
      }
    </astex-editor-dialog>
  `,
  styles: `
    h3 {
      margin: 16px 0 4px;
      font-size: 16px;
    }
    astex-field {
      margin: 10px 0;
    }
    .reset {
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid #b9c1cd;
      border-radius: 6px;
      background: #fff;
      color: var(--ink, #191826);
      font: 700 14px var(--font-body, system-ui, sans-serif);
      cursor: pointer;
    }
    .reset:focus-visible {
      outline: 3px solid #937ff2;
      outline-offset: 3px;
    }
  `,
})
export class GroupDialogComponent {
  readonly group = input.required<RegistryGroup>();
  readonly closed = output<void>();

  protected readonly controls: Record<string, FormControl<string>> = {};
  protected readonly images = signal<Record<string, PickedImage>>({});
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly uploading = signal(0);
  /** Bumped on every control change so `dirty` is re-evaluated. */
  private readonly tick = signal(0);

  private readonly api = inject(EditorApi);
  private readonly content = inject(ContentStore);
  private readonly toast = inject(ToastService);
  private readonly confirmService = inject(EditorConfirmService);
  private readonly dialog = viewChild.required(EditorDialogComponent);
  private readonly pickers = viewChildren(ImagePickerComponent);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private initialImages: Record<string, PickedImage> = {};

  protected readonly dirty = computed(() => {
    this.tick();
    const g = this.group();
    const textsChanged = g.fields.some(
      (f) => isField(f) && this.controls[f.key]?.value !== f.value,
    );
    const imagesChanged = g.images.some((i) => {
      const now = this.images()[i.key];
      const was = this.initialImages[i.key];
      return now && was && (now.path !== was.path || now.alt !== was.alt);
    });
    return textsChanged || imagesChanged;
  });

  protected isHeading(f: RegistryGroup['fields'][number]): f is { heading: string } {
    return !isField(f);
  }

  /** Builds the controls from the group; call before the first render (the service does). */
  init(): void {
    const g = this.group();
    for (const f of g.fields) {
      if (isField(f)) {
        const control = new FormControl(f.value, { nonNullable: true });
        control.valueChanges.subscribe(() => this.tick.update((n) => n + 1));
        this.controls[f.key] = control;
      }
    }
    for (const image of g.images) {
      this.initialImages[image.key] = { ...image.value };
    }
    this.images.set({ ...this.initialImages });
  }

  open(): void {
    this.dialog().open();
  }

  protected setImage(key: string, value: PickedImage): void {
    this.images.update((all) => ({ ...all, [key]: value }));
  }

  protected uploadBusy(busy: boolean): void {
    this.uploading.update((n) => n + (busy ? 1 : -1));
  }

  protected async save(): Promise<void> {
    this.error.set('');
    if (this.uploading() > 0) {
      this.error.set('Изчакайте обработката на изображението.');
      return;
    }
    const g = this.group();

    const values: Record<string, string> = {};
    for (const f of g.fields) {
      if (!isField(f)) continue;
      const raw = this.controls[f.key].value;
      const problem = validateField(f, raw);
      if (problem) {
        this.fail(problem, f.key);
        return;
      }
      if (raw.trim() !== f.value) {
        values[f.key] = raw.trim();
      }
    }

    const images: Record<string, { path: string; alt: string }> = {};
    const replaced: string[] = [];
    for (const i of g.images) {
      const now = this.images()[i.key];
      const was = this.initialImages[i.key];
      if (now.path !== was.path || now.alt.trim() !== was.alt) {
        images[i.key] = { path: now.path, alt: now.alt.trim() };
      }
      if (now.path !== was.path && was.path) {
        replaced.push(i.key);
      }
    }

    if (Object.keys(values).length === 0 && Object.keys(images).length === 0) {
      this.dialog().close();
      return;
    }

    if (replaced.length > 0) {
      const ok = await this.confirmService.confirm({
        title: 'Замяна на изображение',
        message: 'Новото изображение ще замени текущото при запазване на промените.',
        confirm: 'Замени изображението',
      });
      if (!ok) {
        this.error.set('Промените не са запазени.');
        return;
      }
    }

    await this.run(() => this.api.saveGroup(g.id, { values, images }), 'Промените са запазени.');
  }

  protected async reset(): Promise<void> {
    const g = this.group();
    const ok = await this.confirmService.confirm({
      title: 'Връщане по подразбиране',
      message: `Всички промени в „${g.title}“ ще бъдат премахнати и ще се покажат първоначалните текстове и снимки.`,
      confirm: 'Върни',
    });
    if (ok) {
      await this.run(() => this.api.resetGroup(g.id), 'Върнато по подразбиране.');
    }
  }

  /** Runs the request, refreshes the site texts, shows the toast and closes; shows the server's error otherwise. */
  private async run(
    request: () => ReturnType<EditorApi['saveGroup']>,
    done: string,
  ): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(request());
      await this.content.refresh();
      this.toast.show(done);
      this.dialog().close();
    } catch (e) {
      const error = e as ApiError;
      const first = Object.entries(error.errors ?? {})[0];
      this.fail(first?.[1]?.[0] ?? error.message, first?.[0]);
    } finally {
      this.busy.set(false);
    }
  }

  private fail(message: string, key?: string): void {
    this.error.set(message);
    if (!key) return;
    const control = this.host.nativeElement.querySelector<HTMLElement>(
      `[name="${CSS.escape(key)}"]`,
    );
    if (control) {
      control.focus();
    } else {
      this.pickers().forEach((p, i) => {
        if (this.group().images[i]?.key === key) p.showError(message);
      });
    }
  }
}
