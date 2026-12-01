import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { ToolbarModule } from 'primeng/toolbar';
import { InventoryService } from './inventory.service';
import { Subject, takeUntil } from 'rxjs';
import { Product } from '../../core/models/product';
import { TextareaModule } from 'primeng/textarea';
import { exportInventoryToExcel } from '../../shared/utils/export-inventory';
import { NotificationService } from '@core/services/notification';
import { Table } from '@shared/components/table/table';
import { TableSettings } from '@core/models/table-setting';

@Component({
    selector: 'app-inventory',
    imports: [CommonModule, ButtonModule, TextareaModule, InputTextModule, Table, ToolbarModule, InputNumberModule, DialogModule, FormsModule],
    standalone: true,
    templateUrl: './inventory.html'
})
export class Inventory implements OnInit, OnDestroy {
    submitted: boolean = false;

    product!: Product;

    productDialog: boolean = false;

    products = signal<Product[]>([]);

    readonly tableSettings: TableSettings<Product> = {
        recordLabel: 'productos',
        globalFilters: ['name'],
        columns: [
            { field: 'quantity', title: 'Cantidad', width: '6rem' },
            { field: 'name', title: 'Nombre', width: '16rem' },
            { field: 'rentalPrice', title: 'Precio Alquiler', width: '10rem', format: 'cop' },
            { field: 'description', title: 'Descripción', width: '16rem', sortable: false }
        ],
        actions: [{ id: 'edit', icon: 'pi pi-pencil', action: (product) => this.editProduct(product) }]
    };

    destroy$ = new Subject<void>();

    inventoryService = inject(InventoryService);

    private readonly notify = inject(NotificationService);

    ngOnInit() {
        this.getAllInventory();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openNew() {
        this.product = {};
        this.submitted = false;
        this.productDialog = true;
    }

    hideDialog() {
        this.productDialog = false;
        this.submitted = false;
    }

    saveProduct() {
        this.submitted = true;
        let _products = this.products();
        if (!this.product.name?.trim() || !this.product.quantity || !this.product.rentalPrice) {
            return;
        }

        this.inventoryService.addNewProduct(this.product).subscribe({
            next: (saved) => {
                this.notify.success('Producto guardado correctamente.');

                const exist = _products.some((item) => item._id === saved._id);
                if (exist) {
                    _products = _products.map((item) => (item._id === saved._id ? saved : item));
                } else {
                    _products.push(saved);
                }

                this.products.set([..._products]);
            },
            error: () => {
                this.notify.error('No se pudo guardar el producto.');
            },
            complete: () => {
                this.productDialog = false;
                this.product = {};
            }
        });
    }

    async exportExcel() {
        try {
            await exportInventoryToExcel(this.products());
        } catch {
            this.notify.error('No se pudo exportar el inventario.');
        }
    }

    editProduct(product: Product) {
        this.product = { ...product };
        this.productDialog = true;
    }

    private getAllInventory() {
        this.inventoryService
            .getAllInventory()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (products) => {
                    this.products.set(products);
                },
                error: () => {
                    this.notify.error('No se pudo cargar el inventario.');
                }
            });
    }
}
