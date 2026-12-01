import { TableColumn, TableSettings } from '@core/models/table-setting';

/** Fields shared by `IEmployeeService` and the billing snapshot of a service. */
export interface ServiceAmountsRow {
    date: unknown;
    quantity: number;
    service: string;
    servicePrice: number;
    total: number;
    observations: string;
}

export function serviceColumns<T extends ServiceAmountsRow>(): TableColumn<T>[] {
    const columns: TableColumn<ServiceAmountsRow>[] = [
        { field: 'date', title: 'Fecha', width: '14rem', format: 'date' },
        { field: 'quantity', title: 'Cantidad', width: '14rem' },
        { field: 'service', title: 'Servicio', width: '14rem' },
        { field: 'servicePrice', title: 'Precio Servicio', width: '14rem', format: 'cop' },
        { field: 'total', title: 'Total a Pagar', width: '12rem', format: 'cop' },
        { field: 'observations', title: 'Descripción', width: '16rem' }
    ];
    return columns;
}

/** Read-only services table (liquidación, employee billing). */
export function servicesTableSettings<T extends ServiceAmountsRow>(): TableSettings<T> {
    return { columns: serviceColumns<T>() };
}
