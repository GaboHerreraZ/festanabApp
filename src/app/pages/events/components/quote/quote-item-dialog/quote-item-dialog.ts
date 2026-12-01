import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { InputNumberModule } from 'primeng/inputnumber';
import { RadioButtonModule } from 'primeng/radiobutton';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { Item } from '@core/models/event-detail.model';
import { Product } from '@core/models/product';
import { InventoryService } from '../../../../inventory/inventory.service';

/** `client`: full item form. `admin`: AIU line, only the value. `utility`: the AIU utility that drives the rates. */
export type QuoteItemDialogMode = 'client' | 'admin' | 'utility';

const EMPTY_ITEM: Item = { _id: '', name: '', description: '', quantity: 1, rentalPrice: 0, costPrice: 0, owner: 'Propio', done: false };

@Component({
    selector: 'app-quote-item-dialog',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, ReactiveFormsModule, DialogModule, ButtonModule, AutoCompleteModule, InputNumberModule, RadioButtonModule, CheckboxModule, TextareaModule],
    templateUrl: './quote-item-dialog.html'
})
export class QuoteItemDialog {
    private readonly fb = inject(FormBuilder);
    private readonly inventoryService = inject(InventoryService);

    readonly visible = model(false);
    readonly mode = input<QuoteItemDialogMode>('client');
    /** Item being edited, or null for a new one. */
    readonly item = input<Item | null>(null);

    readonly save = output<Item>();

    readonly isAdmin = computed(() => this.mode() !== 'client');

    readonly form = this.fb.nonNullable.group({
        _id: [''],
        name: ['', Validators.required],
        description: [''],
        quantity: [1, [Validators.required, Validators.min(1)]],
        rentalPrice: [0, [Validators.required, Validators.min(1)]],
        costPrice: [0],
        owner: ['Propio' as Item['owner']],
        done: [false]
    });

    /** Unit rental price of the picked inventory product; rentalPrice = unit * quantity. */
    private readonly unitPrice = signal(0);

    private readonly searchTerm$ = new Subject<string>();

    readonly suggestions = toSignal(
        this.searchTerm$.pipe(
            debounceTime(300),
            distinctUntilChanged(),
            switchMap((term) => (term.length < 2 ? of([] as Product[]) : this.inventoryService.getItemInventoryByName(term)))
        ),
        { initialValue: [] as Product[] }
    );

    constructor() {
        effect(() => {
            if (!this.visible()) return;
            const item = this.item();
            this.form.reset({ ...EMPTY_ITEM, ...(item ?? {}) });
            this.unitPrice.set(item && item.quantity ? item.rentalPrice / item.quantity : 0);
            if (this.isAdmin()) this.form.controls.name.disable({ emitEvent: false });
            else this.form.controls.name.enable({ emitEvent: false });
        });
    }

    search(event: AutoCompleteCompleteEvent) {
        // The autocomplete is also a free-text name: keep what the user typed.
        this.form.controls.name.setValue(event.query);
        this.searchTerm$.next(event.query);
    }

    onSelectProduct(event: AutoCompleteSelectEvent) {
        const product: Product = event.value;
        this.unitPrice.set(product.rentalPrice ?? 0);
        this.form.patchValue({
            name: product.name ?? '',
            description: product.description ?? '',
            rentalPrice: Math.round((product.rentalPrice ?? 0) * this.form.controls.quantity.value)
        });
    }

    onQuantityChange(value: number | string | null) {
        const quantity = Number(value);
        if (!quantity || !this.unitPrice()) return;
        this.form.controls.rentalPrice.setValue(Math.round(quantity * this.unitPrice()));
    }

    submit() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        this.save.emit(this.form.getRawValue());
    }

    cancel() {
        this.visible.set(false);
    }
}
