import { inject, Injectable } from '@angular/core';
import { MessageService } from 'primeng/api';

/**
 * Single vocabulary for toasts. `MessageService` is provided in root (app.config.ts) and rendered by
 * one `<p-toast>` in `AppLayout`; public pages outside the layout render their own `<p-toast>`.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
    private readonly messages = inject(MessageService);

    success(detail: string, life = 3000): void {
        this.messages.add({ severity: 'success', summary: 'Éxito', detail, life });
    }

    error(detail: string, life = 4000): void {
        this.messages.add({ severity: 'error', summary: 'Error', detail, life });
    }

    warn(detail: string, summary = 'Atención', life = 3000): void {
        this.messages.add({ severity: 'warn', summary, detail, life });
    }

    info(detail: string, summary = 'Información', life = 3000): void {
        this.messages.add({ severity: 'info', summary, detail, life });
    }
}
