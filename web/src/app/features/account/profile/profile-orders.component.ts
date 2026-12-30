import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';

/** «Моите поръчки». Task 13.8 fills in the empty state; segment 14 provides the orders. */
@Component({
  selector: 'astex-profile-orders',
  imports: [PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-panel>
      <h2>Моите поръчки</h2>
    </astex-panel>
  `,
  styles: `
    h2 {
      margin: 0;
      font-size: 28px;
    }
  `,
})
export class ProfileOrdersComponent {}
