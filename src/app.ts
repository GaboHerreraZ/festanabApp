import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Loading } from './app/shared/components/loading/loading';

@Component({
    selector: 'app-root',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterModule, Loading],
    template: `
        <app-loading />
        <router-outlet></router-outlet>
    `
})
export class App {}
