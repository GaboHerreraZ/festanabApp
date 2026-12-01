import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { LayoutService } from '../service/layout.service';

/** Dark-mode toggle for the pages rendered outside `AppLayout` (login, 404). */
@Component({
    selector: 'app-floating-configurator',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonModule],
    template: `
        <div class="fixed flex gap-4 top-8 right-8">
            <p-button type="button" (onClick)="layoutService.toggleDarkTheme()" [rounded]="true" [icon]="layoutService.isDarkTheme() ? 'pi pi-moon' : 'pi pi-sun'" severity="secondary" />
        </div>
    `
})
export class AppFloatingConfigurator {
    readonly layoutService = inject(LayoutService);
}
