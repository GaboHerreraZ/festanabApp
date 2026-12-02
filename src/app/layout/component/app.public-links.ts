import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TooltipModule } from 'primeng/tooltip';
import { PublicLinkService } from '@core/services/public-link';

/**
 * Topbar shortcuts to the two screens that otherwise need a hand-typed URL, both opened in a new tab
 * so the current screen is not lost. The public URL comes from `PublicLinkService`; `/debug` is an
 * internal route, so it stays a plain router link. The icons mirror the in-app tabs each one leads to
 * (`work-record.ts`, `debug.ts`). The quotation and payment-receipt links are not here: they need
 * ids, and the event-detail tabs already hand them out.
 */
@Component({
    selector: 'app-public-links',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterModule, TooltipModule],
    template: `
        <div class="flex items-center gap-2">
            <button type="button" class="layout-topbar-action shrink-0" (click)="openHoursRecord()" pTooltip="Registro de Horas" tooltipPosition="bottom" aria-label="Registro de Horas">
                <i class="pi pi-calendar-clock"></i>
            </button>
            <a class="layout-topbar-action shrink-0" routerLink="/debug" target="_blank" pTooltip="Calculadora de Horas" tooltipPosition="bottom" aria-label="Calculadora de Horas">
                <i class="pi pi-calculator"></i>
            </a>
        </div>
    `
})
export class AppPublicLinks {
    private readonly publicLink = inject(PublicLinkService);

    openHoursRecord() {
        this.publicLink.openInNewTab(this.publicLink.employeeHoursRecord());
    }
}
