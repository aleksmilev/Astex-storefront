import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ContentStore } from '../../data/content.store';

/** The four contact panels (replaces the first section of the "Контакти" page). Values come from the CMS. */
@Component({
  selector: 'astex-contact-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-cms-group': 'info.contact' },
  template: `
    <div class="contact-grid">
      <div class="panel">
        <h3>Продажби и оферти</h3>
        <p>{{ content.text('shared.phone')() }}<br />{{ content.text('shared.email')() }}</p>
      </div>
      <div class="panel">
        <h3>ИТ поддръжка</h3>
        <p>
          {{ content.text('info.contact.support_email')() }}<br />{{
            content.text('info.contact.support_hours')()
          }}
        </p>
      </div>
      <div class="panel">
        <h3>Адрес</h3>
        <p>
          {{ content.text('shared.address')() }}<br />{{
            content.text('info.contact.address_note')()
          }}
        </p>
      </div>
      <div class="panel">
        <h3>Фирмени данни</h3>
        <p>{{ content.text('shared.company')() }}<br />ЕИК: {{ content.text('shared.eik')() }}</p>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .contact-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .panel {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
      padding: 16px;
      min-width: 0;
    }
    h3 {
      margin: 0 0 8px;
      font-size: 18px;
    }
    p {
      margin: 0;
      line-height: 1.65;
      overflow-wrap: anywhere;
    }
    @media (max-width: 760px) {
      .contact-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ContactGridComponent {
  protected readonly content = inject(ContentStore);
}
