import { sumColumns, TableColumn, TableFooter, TableSettings } from '@core/models/table-setting';

/** The surcharge buckets every hour row carries (`IHour` and the billing snapshot share them). */
export interface HourAmountsRow {
    date: unknown;
    startTime: unknown;
    endTime?: unknown;
    hourPrice: number;
    hrsOrd: number;
    valHrsOrd: number;
    hrsExtDia: number;
    valExtDia: number;
    hrsNoc: number;
    valHrsNoc: number;
    hrsExtNoc: number;
    valExtNoc: number;
    hrsDomDia: number;
    valDomDia: number;
    hrsExtDomDia: number;
    valExtDomDia: number;
    hrsDomNoc: number;
    valDomNoc: number;
    hrsExtDomNoc: number;
    valExtDomNoc: number;
    total: number;
}

export const HOUR_AMOUNT_FIELDS = [
    'hrsOrd',
    'valHrsOrd',
    'hrsExtDia',
    'valExtDia',
    'hrsNoc',
    'valHrsNoc',
    'hrsExtNoc',
    'valExtNoc',
    'hrsDomDia',
    'valDomDia',
    'hrsExtDomDia',
    'valExtDomDia',
    'hrsDomNoc',
    'valDomNoc',
    'hrsExtDomNoc',
    'valExtDomNoc',
    'total'
] as const;

/** Date, times, price per hour and every surcharge bucket, in the order the payroll screens show them. */
export function hourColumns<T extends HourAmountsRow>(): TableColumn<T>[] {
    const columns: TableColumn<HourAmountsRow>[] = [
        { field: 'date', title: 'Fecha', width: '14rem', format: 'date' },
        { field: 'startTime', title: 'Hora Inicio', width: '10rem', format: 'time' },
        { field: 'endTime', title: 'Hora Fin', width: '10rem', format: 'time' },
        { field: 'hourPrice', title: 'Precio Hora', width: '10rem', format: 'cop' },
        { field: 'hrsOrd', title: 'Horas Ordinarias', width: '10rem' },
        { field: 'valHrsOrd', title: 'Valor Horas Ordinarias', width: '12rem', format: 'cop' },
        { field: 'hrsExtDia', title: 'Horas Extras Diurnas', width: '10rem' },
        { field: 'valExtDia', title: 'Valor Horas Extras Diurnas', width: '12rem', format: 'cop' },
        { field: 'hrsNoc', title: 'Horas Nocturnas Ordinarias', width: '10rem' },
        { field: 'valHrsNoc', title: 'Valor Hora Nocturna Ordinaria', width: '12rem', format: 'cop' },
        { field: 'hrsExtNoc', title: 'Horas Extras Nocturnas Ordinarias', width: '10rem' },
        { field: 'valExtNoc', title: 'Valor Horas Extras Nocturnas Ordinarias', width: '12rem', format: 'cop' },
        { field: 'hrsDomDia', title: 'Horas Diurnas Dominicales', width: '10rem' },
        { field: 'valDomDia', title: 'Valor Horas Diurnas Dominicales', width: '12rem', format: 'cop' },
        { field: 'hrsExtDomDia', title: 'Horas Extra Diurnas Dominicales', width: '10rem' },
        { field: 'valExtDomDia', title: 'Valor Horas Extra Diurnas Dominicales', width: '12rem', format: 'cop' },
        { field: 'hrsDomNoc', title: 'Horas Nocturnas Dominicales', width: '10rem' },
        { field: 'valDomNoc', title: 'Valor Horas Nocturnas Dominicales', width: '12rem', format: 'cop' },
        { field: 'hrsExtDomNoc', title: 'Horas Extras Nocturnas Dominicales', width: '10rem' },
        { field: 'valExtDomNoc', title: 'Valor Horas Extras Nocturnas Dominicales', width: '12rem', format: 'cop' },
        { field: 'total', title: 'Total a Pagar', width: '12rem', format: 'cop' }
    ];
    return columns;
}

/** Read-only hours table (liquidación, employee billing). */
export function hoursTableSettings<T extends HourAmountsRow>(): TableSettings<T> {
    return { columns: hourColumns<T>() };
}

export function sumHourAmounts<T extends HourAmountsRow>(rows: readonly T[]): TableFooter<T> {
    return sumColumns(rows, HOUR_AMOUNT_FIELDS);
}
