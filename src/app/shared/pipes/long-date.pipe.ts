import { DatePipe } from '@angular/common';
import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';

/** "5 de marzo de 2026": the long date format the app uses everywhere (`| longDate`). */
@Pipe({ name: 'longDate', standalone: true })
export class LongDatePipe implements PipeTransform {
    private readonly date = new DatePipe(inject(LOCALE_ID));

    transform(value: Date | string | number | null | undefined): string | null {
        return this.date.transform(value, "d 'de' MMMM 'de' y");
    }
}
