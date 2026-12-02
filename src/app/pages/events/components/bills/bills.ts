import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map, startWith, Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToolbarModule } from 'primeng/toolbar';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { Table } from '@shared/components/table/table';
import { sumColumns, TableSettings } from '@core/models/table-setting';
import { Bill } from '@core/models/bill';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { refreshable } from '@shared/utils/refreshable';
import { FormDialog } from '@shared/components/form-dialog/form-dialog';
import { FieldError } from '@shared/components/field-error/field-error';
import { EventsService } from '../../events.service';

const asOptions = (values: readonly string[]) => values.map((value) => ({ key: value, value }));

@Component({
    selector: 'app-bills',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveFormsModule, Table, ButtonModule, CheckboxModule, InputTextModule, TextareaModule, SelectModule, DatePickerModule, InputNumberModule, ToolbarModule, FormDialog, FieldError],
    templateUrl: './bills.html'
})
export class Bills {
    private readonly destroyRef = inject(DestroyRef);
    private readonly fb = inject(FormBuilder);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    readonly eventService = inject(EventsService);

    readonly eventId = this.eventService.eventId$;
    readonly isCompleted = this.eventService.isEventCompleted$;

    private readonly refresh$ = new Subject<void>();
    readonly bills = refreshable(this.eventId, this.refresh$, (id) => this.eventService.getBills(id), [] as Bill[]);
    readonly billsFooter = computed(() => sumColumns(this.bills(), ['value']));

    readonly billDialog = signal(false);

    readonly paymentTypes = asOptions(['Efectivo', 'Transferencia']);
    readonly billTypes = asOptions(['Administración', 'Transporte', 'Alimentación', 'Imprevistos']);
    readonly paymentCompanies = asOptions(['Banco de Bogotá', 'Bancolombia', 'Nequi']);

    readonly form = this.fb.nonNullable.group({
        _id: [''],
        date: [new Date(), Validators.required],
        name: ['', Validators.required],
        value: [0, [Validators.required, Validators.min(1)]],
        paymentType: ['' as Bill['paymentType'] | '', Validators.required],
        paymentCompany: [null as Bill['paymentCompany']],
        billType: [''],
        observations: [''],
        conciliation: [false]
    });

    readonly tableSettings: TableSettings<Bill> = {
        globalFilters: ['name', 'observations', 'paymentType', 'paymentCompany'],
        columns: [
            { field: 'date', title: 'Fecha', width: '16rem', format: 'date' },
            { field: 'name', title: 'Concepto', width: '16rem' },
            { field: 'value', title: 'Valor', width: '10rem', format: 'cop' },
            { field: 'paymentType', title: 'Tipo de Pago', width: '12rem' },
            { field: 'paymentCompany', title: 'Medio de Pago', width: '12rem' },
            { field: 'observations', title: 'Observaciones', width: '20rem' },
            { field: 'conciliation', title: 'Conciliación', width: '10rem', type: 'boolean' },
            { field: 'billType', title: 'Tipo de Gasto', width: '10rem' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row) => this.openDialog(row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row) => this.deleteBill(row) }
        ]
    };

    constructor() {
        // The bank is only meaningful (and required) for transfers; otherwise it travels as null.
        this.form.controls.paymentType.valueChanges.pipe(takeUntilDestroyed()).subscribe((type) => {
            const company = this.form.controls.paymentCompany;
            const isTransfer = type === 'Transferencia';
            company.setValidators(isTransfer ? [Validators.required] : []);
            if (!isTransfer) company.setValue(null, { emitEvent: false });
            company.updateValueAndValidity({ emitEvent: false });
        });
    }

    /** Drives the "Medio de Pago" field; as a signal it also works under OnPush. */
    readonly isTransfer = toSignal(
        this.form.controls.paymentType.valueChanges.pipe(
            startWith(this.form.controls.paymentType.value),
            map((type) => type === 'Transferencia')
        ),
        { initialValue: false }
    );

    openDialog(bill: Bill | null) {
        this.form.reset();
        if (bill) this.form.patchValue({ ...bill, date: new Date(bill.date) });
        this.billDialog.set(true);
    }

    hideDialog() {
        this.billDialog.set(false);
    }

    saveBill() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const { _id, paymentCompany, ...rest } = this.form.getRawValue();
        // El backend valida el enum: sin selección se envía null, no ''.
        const bill = { ...rest, paymentCompany: paymentCompany || null, ...(_id ? { _id } : {}), eventId: this.eventId() } as Bill;
        this.eventService
            .addEditBill(bill)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.billDialog.set(false);
                this.refresh$.next();
                this.eventService.refreshTotals();
                this.notify.success('Gasto guardado correctamente.');
            });
    }

    private deleteBill(bill: Bill) {
        this.confirm
            .delete('el gasto', bill.name)
            .pipe(
                switchMap(() => this.eventService.deleteBill(bill._id)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(() => {
                this.refresh$.next();
                this.eventService.refreshTotals();
                this.notify.success('Gasto eliminado correctamente');
            });
    }
}
