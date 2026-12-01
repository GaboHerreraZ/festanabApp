import { inject, Injectable } from '@angular/core';
import { ConfirmationService } from 'primeng/api';
import { Observable } from 'rxjs';

export interface ConfirmOptions {
    header?: string;
    acceptLabel?: string;
    rejectLabel?: string;
    icon?: string;
}

/**
 * Observable wrapper over PrimeNG's `ConfirmationService`. The returned stream emits once when the
 * user accepts and completes either way, so a plain `.subscribe(() => ...)` never leaks.
 * `ConfirmationService` is provided in root and rendered by one `<p-confirmdialog>` in `AppLayout`;
 * public pages outside the layout render their own dialog.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
    private readonly confirmation = inject(ConfirmationService);

    confirm(message: string, options: ConfirmOptions = {}): Observable<void> {
        return new Observable<void>((subscriber) => {
            this.confirmation.confirm({
                message,
                header: options.header ?? 'Confirmar',
                icon: options.icon ?? 'pi pi-exclamation-triangle',
                acceptLabel: options.acceptLabel ?? 'Sí',
                rejectLabel: options.rejectLabel ?? 'No',
                accept: () => {
                    subscriber.next();
                    subscriber.complete();
                },
                reject: () => subscriber.complete()
            });
        });
    }

    /** "¿Está seguro de eliminar <what>: <name>?" */
    delete(what: string, name?: string): Observable<void> {
        const target = name ? `${what}: ${name}` : what;
        return this.confirm(`¿Está seguro de eliminar ${target}?`);
    }
}
