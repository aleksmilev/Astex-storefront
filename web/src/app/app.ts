import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShellComponent } from './layout/shell/shell.component';
import { SkipLinkComponent } from './shared/ui/skip-link/skip-link.component';

@Component({
  imports: [SkipLinkComponent, ShellComponent],
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-skip-link />
    <astex-shell />
  `,
})
export class App {}
