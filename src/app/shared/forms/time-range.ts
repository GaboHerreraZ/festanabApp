import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Default shift proposed in the hour dialogs: today, 06:00 to 07:00. */
export function defaultTimeRange(): { startTime: Date; endTime: Date } {
    const startTime = new Date();
    startTime.setHours(6, 0, 0, 0);
    const endTime = new Date();
    endTime.setHours(7, 0, 0, 0);
    return { startTime, endTime };
}

/** Upper bound for the date pickers: hours cannot be registered in the future. */
export function endOfToday(): Date {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d;
}

/** Group validator: flags `startAfterEnd` when `startTime` is later than `endTime`. */
export const startBeforeEndValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
    const start = group.get('startTime')?.value;
    const end = group.get('endTime')?.value;
    if (!start || !end) return null;
    return new Date(start).getTime() > new Date(end).getTime() ? { startAfterEnd: true } : null;
};
