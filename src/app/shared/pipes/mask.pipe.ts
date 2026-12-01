import { Pipe, PipeTransform } from '@angular/core';

/** Replaces every character with `*`, keeping the length, so a hidden total still hints at its size. */
@Pipe({ name: 'mask', standalone: true })
export class MaskPipe implements PipeTransform {
    transform(value: string | number | null | undefined, visible = false): string {
        if (value == null) return '';

        const text = value.toString();
        return visible ? text : '*'.repeat(text.length);
    }
}
