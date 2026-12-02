import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { LayoutService } from '../service/layout.service';
import { AppPublicLinks } from './app.public-links';

@Component({
    selector: 'app-topbar',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterModule, AppPublicLinks],
    template: `
        <div class="layout-topbar">
            <div class="layout-topbar-logo-container">
                <button class="layout-menu-button layout-topbar-action" (click)="layoutService.onMenuToggle()">
                    <i class="pi pi-bars"></i>
                </button>
                <a class="layout-topbar-logo" routerLink="/">
                    <img src="assets/images/festanab.png" alt="Festanab" class="w-20" />
                </a>
            </div>

            <div class="layout-topbar-actions">
                <app-public-links />

                <div class="layout-config-menu">
                    <button type="button" class="layout-topbar-action" (click)="layoutService.toggleDarkTheme()">
                        <i [class]="layoutService.isDarkTheme() ? 'pi pi-moon' : 'pi pi-sun'"></i>
                    </button>
                </div>
            </div>
        </div>
    `
})
export class AppTopbar {
    readonly layoutService = inject(LayoutService);
}
