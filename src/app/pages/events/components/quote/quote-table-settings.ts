import { TableSettings } from '@core/models/table-setting';
import { Item } from '@core/models/event-detail.model';

export interface QuoteTableCallbacks {
    edit: (sectionId: string, item: Item) => void;
    remove: (sectionId: string, item: Item) => void;
}

/** Client-facing sections: quantity, name, done tag, cost and rental prices, owner. */
export function clientSectionTable(on: QuoteTableCallbacks): TableSettings<Item> {
    return {
        globalFilters: ['name', 'description'],
        columns: [
            { field: 'quantity', title: 'Cantidad', width: '5rem' },
            { field: 'name', title: 'Nombre', width: '16rem' },
            { field: 'done', title: 'Estado', width: '10rem', type: 'tag', sortable: false },
            { field: 'costPrice', title: 'Valor Costo', width: '10rem', format: 'cop' },
            { field: 'rentalPrice', title: 'Valor Alquiler', width: '10rem', format: 'cop' },
            { field: 'owner', title: 'Propietario', width: '10rem' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row, ctx) => on.edit(ctx.parentId!, row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row, ctx) => on.remove(ctx.parentId!, row) }
        ],
        tag: {
            severity: (item) => (item.done ? 'success' : 'danger'),
            label: (item) => (item.done ? 'Completado' : 'Pendiente')
        }
    };
}

/** Admin (AIU) sections: description and value only; the rate lines are edited through "Utilidad". */
export function adminSectionTable(on: Pick<QuoteTableCallbacks, 'edit'>): TableSettings<Item> {
    return {
        globalFilters: ['name', 'description'],
        columns: [
            { field: 'name', title: 'Descripción', width: '16rem' },
            { field: 'rentalPrice', title: 'Valor', width: '10rem', format: 'cop' }
        ],
        actions: [{ id: 'edit', icon: 'pi pi-pencil', action: (row, ctx) => on.edit(ctx.parentId!, row) }]
    };
}
