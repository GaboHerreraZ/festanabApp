import { CurrencyPipe } from '@angular/common';
import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';

/** Colombian pesos, no decimals: the one money format the app uses (`| cop`). */
@Pipe({ name: 'cop', standalone: true })
export class CopPipe implements PipeTransform {
    private readonly currency = new CurrencyPipe(inject(LOCALE_ID));

    transform(value: number | string | null | undefined): string | null {
        return this.currency.transform(value, 'COP', 'symbol', '1.0-0');
    }
}
