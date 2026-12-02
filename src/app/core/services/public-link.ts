import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Builds the absolute URLs handed to customers and employees. These point at the unguarded routes in
 * `src/app.routes.ts`; keep both in sync. Consumed by the event-detail tabs and by the topbar
 * shortcuts (`layout/component/app.public-links.ts`).
 */
@Injectable({ providedIn: 'root' })
export class PublicLinkService {
    private readonly router = inject(Router);
    private readonly document = inject(DOCUMENT);

    customerQuotation(quoteId: string): string {
        return this.absolute(['/customer-quotation', quoteId]);
    }

    employeeBilling(eventId: string, employeeId: string): string {
        return this.absolute(['/employee-billing', eventId, employeeId]);
    }

    /** The one public page that needs no id: the employee looks itself up by cédula. */
    employeeHoursRecord(): string {
        return this.absolute(['/employee-hours-record']);
    }

    openInNewTab(url: string): void {
        this.document.defaultView?.open(url, '_blank', 'noopener');
    }

    private absolute(commands: string[]): string {
        const path = this.router.serializeUrl(this.router.createUrlTree(commands));
        return `${this.document.location.origin}${path}`;
    }
}
