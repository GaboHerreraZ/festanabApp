import { CommonModule } from '@angular/common';
import { Component, effect, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { Clipboard } from '@angular/cdk/clipboard';
import { ActivatedRoute } from '@angular/router';
import { PublicLinkService } from '@core/services/public-link';
import { ToolbarModule } from 'primeng/toolbar';

import { Table } from '../../../../shared/components/table/table';
import { TableSettings } from '../../../../core/models/table-setting';
import { CustomerQuote as CustomerQuoteModel } from '../../../../core/models/customer-quote';
import { EventsService } from '../../events.service';
import { Subject, takeUntil } from 'rxjs';
import { apiErrorMessage } from '../../../../core/http/api-error';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-customer-quote',
    templateUrl: './customer-quote.html',
    standalone: true,
    imports: [ButtonModule, CommonModule, Table, ToolbarModule]
})
export class CustomerQuote implements OnInit, OnDestroy {
    tableSettings: TableSettings = {
        includesTotal: true,
        columns: [
            { field: 'createdAt', header: 'Fecha Creación' },
            { field: 'totalRentalPrice', header: 'Costo Total' },
            { field: 'totalHourCost', header: 'Total Mano de Obra' },
            { field: 'totalBillValue', header: 'Total Gastos' },
            { field: 'utility', header: 'Utilidad' }
        ],
        globalFiltes: ['employee', 'cc'],
        header: [
            {
                pipe: 'date',
                id: 'createdAt',
                title: 'Fecha Creación',
                size: '16rem'
            },
            {
                pipe: 'price',
                id: 'totalRentalPrice',
                title: 'Costo Total',
                size: '12rem'
            },
            {
                pipe: 'price',
                id: 'totalHourCost',
                title: 'Total Mano de Obra',
                size: '14rem'
            },
            {
                pipe: 'price',
                id: 'totalBillValue',
                title: 'Total Gastos',
                size: '14rem'
            },
            {
                pipe: 'price',
                id: 'utility',
                title: 'Utilidad',
                size: '14rem'
            }
        ],
        actions: [
            {
                id: 'edit',
                icon: 'pi pi-eye',
                action: (rowData: any) => this.viewQuote(rowData.item)
            },
            {
                id: 'copy',
                icon: 'pi pi-copy',
                action: (rowData: any) => this.copyUrlQuote(rowData.item)
            },
            {
                id: 'delete',
                icon: 'pi pi-trash',
                action: (rowData: any) => this.deleteQuote(rowData.item)
            }
        ]
    };

    activeRoute = inject(ActivatedRoute);
    eventService = inject(EventsService);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);

    destroy$ = new Subject<void>();

    eventId = signal<string>('');
    quotes = signal<CustomerQuoteModel[]>([]);

    private readonly clipboard = inject(Clipboard);
    private readonly publicLink = inject(PublicLinkService);

    constructor() {
        effect(() => {
            const id = this.eventId();
            if (id) {
                this.getAllCustomerQuotes(id);
            }
        });
    }

    ngOnInit(): void {
        this.getEventId();
    }
    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    newQuote() {
        this.eventService
            .newCustomerQuote(this.eventId())
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (quote) => {
                    this.quotes.update((quotes) => [quote, ...quotes]);
                    this.notify.success('Cotización creada');
                },
                error: (err: unknown) => this.notify.error(apiErrorMessage(err, 'No se pudo crear la cotización'))
            });
    }

    private getEventId() {
        this.activeRoute.parent?.params.subscribe((params) => {
            this.eventId.set(params['id'] || '');
        });
    }

    private copyUrlQuote(quote: any) {
        this.clipboard.copy(this.publicLink.customerQuotation(quote._id));
        this.notify.success('URL copiada al portapapeles');
    }

    private viewQuote(quote: any) {
        this.publicLink.openInNewTab(this.publicLink.customerQuotation(quote._id));
    }

    private getAllCustomerQuotes(eventId: string) {
        this.eventService
            .getAllCustomerQuotes(eventId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (quotes) => {
                    this.quotes.set(quotes);
                },
                error: (err: unknown) => this.notify.error(apiErrorMessage(err, 'No se pudieron cargar las cotizaciones'))
            });
    }

    private deleteQuote(item: CustomerQuoteModel) {
        this.confirm.delete('la cotización').subscribe(() => {
            this.eventService
                .deleteCustomerQuote(item._id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (quoteDelete) => {
                        this.quotes.update((quotes: CustomerQuoteModel[]) => {
                            return quotes.filter((quote) => quote._id !== quoteDelete._id);
                        });

                        this.notify.success('Cotización eliminada correctamente');
                    }
                });
        });
    }
}
