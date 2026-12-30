import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { ControlDirective, FieldComponent } from '../../../shared/ui/field/field.component';
import { EditorApi } from '../editor-api.service';

export interface PickedImage {
  path: string;
  url: string;
  alt: string;
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const TYPES_MESSAGE = 'Позволени са JPG, PNG, WebP и AVIF.';
export const SIZE_MESSAGE = 'Файлът е по-голям от 15 MB.';

/** The type and size checks the server repeats (demo `process()`); returns a message or `null`. */
export function checkImageFile(file: { type: string; size: number }): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return TYPES_MESSAGE;
  if (file.size > MAX_IMAGE_BYTES) return SIZE_MESSAGE;
  return null;
}

let nextId = 0;

/**
 * Image slot picker (demo `imagePicker`): preview or «Няма изображение», a keyboard-accessible drop zone, a file
 * button, the hint, and the alternative text. A chosen file is uploaded at once (`POST /api/editor/images`); the
 * `busy` output tells the dialog to hold its save button meanwhile.
 */
@Component({
  selector: 'astex-image-picker',
  imports: [FieldComponent, ControlDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (label()) {
      <h4>{{ label() }}</h4>
    }
    <div class="row">
      <div class="preview">
        @if (value().url) {
          <img [src]="value().url" [alt]="value().alt || 'Преглед'" />
        } @else {
          <span class="hint">Няма изображение</span>
        }
      </div>
      <div class="side">
        <div
          class="zone"
          [class.over]="over()"
          [class.busy]="uploading()"
          tabindex="0"
          role="button"
          aria-label="Изберете или плъзнете изображение"
          (keydown)="onKey($event)"
          (click)="onZoneClick($event)"
          (dragenter)="drag($event, true)"
          (dragover)="drag($event, true)"
          (dragleave)="drag($event, false)"
          (drop)="drop($event)"
        >
          <strong>Изберете или плъзнете изображение</strong>
          <button type="button" class="pick" (click)="file.click()">Избери файл</button>
          <small class="hint">JPG, PNG, WebP, AVIF · до 15 MB</small>
        </div>
        <input
          #file
          type="file"
          hidden
          tabindex="-1"
          [accept]="accept"
          (change)="onFile(file.files?.[0]); file.value = ''"
        />
        <astex-field
          label="Алтернативен текст"
          hint="Кратко описание за потребители на екранен четец."
        >
          <input
            astexControl
            type="text"
            maxlength="250"
            autocomplete="off"
            [value]="value().alt"
            (input)="setAlt($any($event.target).value)"
          />
        </astex-field>
        <p class="msg" role="alert">{{ message() }}</p>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      margin: 12px 0;
    }
    h4 {
      margin: 0 0 8px;
      font-size: 16px;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(140px, 220px) 1fr;
      gap: 16px;
      align-items: start;
    }
    @media (max-width: 600px) {
      .row {
        grid-template-columns: 1fr;
      }
    }
    .preview {
      display: grid;
      place-items: center;
      min-height: 120px;
      border: 1px solid var(--line, #dce1e8);
      border-radius: 6px;
      background: var(--bg, #f7f8fa);
      overflow: hidden;
    }
    .preview img {
      display: block;
      max-width: 100%;
      max-height: 180px;
    }
    .hint {
      font-weight: 400;
      color: var(--muted, #505b6c);
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }
    .zone {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      padding: 14px;
      border: 2px dashed #b9c1cd;
      border-radius: 6px;
      cursor: pointer;
    }
    .zone.over {
      border-color: var(--accent, #5038c4);
      background: #f0edff;
    }
    .zone.busy {
      opacity: 0.6;
      cursor: progress;
    }
    .zone:focus-visible,
    .pick:focus-visible {
      outline: 3px solid #937ff2;
      outline-offset: 3px;
    }
    .pick {
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid #b9c1cd;
      border-radius: 6px;
      background: #fff;
      color: var(--ink, #191826);
      font: 700 14px var(--font-body, system-ui, sans-serif);
      cursor: pointer;
    }
    .msg {
      min-height: 0;
      margin: 0;
      font-weight: 600;
      color: var(--danger, #9e2536);
    }
  `,
})
export class ImagePickerComponent {
  readonly label = input('');
  readonly value = model.required<PickedImage>();
  /** True while a file is uploading. */
  readonly busy = output<boolean>();

  protected readonly accept = IMAGE_TYPES.join(',');
  protected readonly over = signal(false);
  protected readonly uploading = signal(false);
  protected readonly message = signal('');

  private readonly api = inject(EditorApi);
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');
  protected readonly id = `astex-image-picker-${nextId++}`;

  /** Shows an error that came from saving (e.g. the server rejected the path). */
  showError(message: string): void {
    this.message.set(message);
  }

  protected setAlt(alt: string): void {
    this.value.update((v) => ({ ...v, alt }));
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      this.fileInput().nativeElement.click();
    }
  }

  protected onZoneClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.fileInput().nativeElement.click();
    }
  }

  protected drag(event: DragEvent, over: boolean): void {
    event.preventDefault();
    this.over.set(over);
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.over.set(false);
    void this.onFile(event.dataTransfer?.files?.[0]);
  }

  protected async onFile(file: File | undefined | null): Promise<void> {
    if (!file || this.uploading()) return;
    this.message.set('');

    const problem = checkImageFile(file);
    if (problem) {
      this.message.set(problem);
      return;
    }

    this.uploading.set(true);
    this.busy.emit(true);
    try {
      const uploaded = await firstValueFrom(this.api.uploadImage(file));
      this.value.update((v) => ({ ...v, path: uploaded.path, url: uploaded.url }));
    } catch (error) {
      const api = error as ApiError;
      this.message.set(api.errors?.['image']?.[0] ?? api.message);
    } finally {
      this.uploading.set(false);
      this.busy.emit(false);
    }
  }
}
