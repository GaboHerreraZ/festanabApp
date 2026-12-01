import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { TableFormat } from '@core/models/table-setting';

/** Renders a cell or footer value according to the column's `format`. Pure, so it memoises per cell. */
@Pipe({ name: 'tableFormat', standalone: true })
export class TableFormatPipe implements PipeTransform {
    private readonly locale = inject(LOCALE_ID);
    private readonly currency = new CurrencyPipe(this.locale);
    private readonly date = new DatePipe(this.locale);
    private readonly decimal = new DecimalPipe(this.locale);

    transform(value: unknown, format: TableFormat | undefined): string {
        if (value === null || value === undefined || value === '') return '';

        switch (format) {
            case 'cop':
                return this.currency.transform(value as number | string, 'COP', 'symbol', '1.0-0') ?? '';
            case 'date':
                return this.date.transform(value as string | Date, "d 'de' MMMM 'de' y") ?? '';
            case 'shortDate':
                return this.date.transform(value as string | Date, 'd MMM y') ?? '';
            case 'time':
                return this.date.transform(value as string | Date, 'h:mm a') ?? '';
            case 'decimal':
                return this.decimal.transform(value as number | string, '1.0-2') ?? '';
            default:
                return String(value);
        }
    }
}
