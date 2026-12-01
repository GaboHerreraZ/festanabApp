import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Clipboard } from '@angular/cdk/clipboard';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { Table } from '@shared/components/table/table';
import { TableSettings } from '@core/models/table-setting';
import { CustomerQuote as CustomerQuoteModel } from '@core/models/customer-quote';
import { apiErrorMessage } from '@core/http/api-error';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { PublicLinkService } from '@core/services/public-link';
import { refreshable } from '@shared/utils/refreshable';
import { EventsService } from '../../events.service';

/** History of the quotes sent to the customer, with their public links. */
@Component({
    selector: 'app-customer-quote',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonModule, CommonModule, Table, ToolbarModule],
    templateUrl: './customer-quote.html'
})
export class CustomerQuote {
    private readonly destroyRef = inject(DestroyRef);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    private readonly clipboard = inject(Clipboard);
    private readonly publicLink = inject(PublicLinkService);
    readonly eventService = inject(EventsService);

    readonly eventId = this.eventService.eventId$;
    readonly isCompleted = this.eventService.isEventCompleted$;

    private readonly refresh$ = new Subject<void>();
    readonly quotes = refreshable(this.eventId, this.refresh$, (id) => this.eventService.getAllCustomerQuotes(id), [] as CustomerQuoteModel[]);

    readonly tableSettings: TableSettings<CustomerQuoteModel> = {
        columns: [
            { field: 'createdAt', title: 'Fecha Creación', width: '16rem', format: 'date' },
            { field: 'totalRentalPrice', title: 'Costo Total', width: '12rem', format: 'cop' },
            { field: 'totalHourCost', title: 'Total Mano de Obra', width: '14rem', format: 'cop' },
            { field: 'totalBillValue', title: 'Total Gastos', width: '14rem', format: 'cop' },
            { field: 'utility', title: 'Utilidad', width: '14rem', format: 'cop' }
        ],
        actions: [
            { id: 'view', icon: 'pi pi-eye', tooltip: 'Ver', action: (row) => this.viewQuote(row) },
            { id: 'copy', icon: 'pi pi-copy', tooltip: 'Copiar link', action: (row) => this.copyUrlQuote(row) },
            { id: 'delete', icon: 'pi pi-trash', tooltip: 'Eliminar', action: (row) => this.deleteQuote(row) }
        ]
    };

    newQuote() {
        this.eventService
            .newCustomerQuote(this.eventId())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.refresh$.next();
                    this.notify.success('Cotización creada');
                },
                error: (err: unknown) => this.notify.error(apiErrorMessage(err, 'No se pudo crear la cotización'))
            });
    }

    private copyUrlQuote(quote: CustomerQuoteModel) {
        this.clipboard.copy(this.publicLink.customerQuotation(quote._id));
        this.notify.success('URL copiada al portapapeles');
    }

    private viewQuote(quote: CustomerQuoteModel) {
        this.publicLink.openInNewTab(this.publicLink.customerQuotation(quote._id));
    }

    private deleteQuote(quote: CustomerQuoteModel) {
        this.confirm
            .delete('la cotización')
            .pipe(
                switchMap(() => this.eventService.deleteCustomerQuote(quote._id)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(() => {
                this.refresh$.next();
                this.notify.success('Cotización eliminada correctamente');
            });
    }
}
