import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ConfirmService } from '@core/services/confirm';
import { AuthService } from '@core/services/auth';
import { AppMenu } from './app.menu';

@Component({
    selector: 'app-sidebar',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [AppMenu, ButtonModule],
    template: `
        <div class="layout-sidebar flex flex-col h-full">
            <div class="flex-1 overflow-y-auto">
                <app-menu></app-menu>
            </div>
            <div class="p-4 border-t border-gray-200">
                <p-button label="Cerrar Sesión" icon="pi pi-sign-out" severity="danger" [outlined]="true" styleClass="w-full" (onClick)="confirmLogout()" />
            </div>
        </div>
    `
})
export class AppSidebar {
    private readonly confirm = inject(ConfirmService);
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);

    confirmLogout() {
        this.confirm.confirm('¿Está seguro que desea cerrar sesión?', { header: 'Cerrar Sesión', acceptLabel: 'Sí, cerrar sesión', rejectLabel: 'Cancelar' }).subscribe(async () => {
            await this.authService.logout();
            this.router.navigate(['/auth/login']);
        });
    }
}
