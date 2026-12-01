import { Pipe, PipeTransform } from '@angular/core';

/** `| fileSize` — "1.2 MB" / "340 KB". */
@Pipe({ name: 'fileSize', standalone: true })
export class FileSizePipe implements PipeTransform {
    transform(bytes: number | null | undefined): string {
        if (!bytes) return '0 KB';
        if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        return `${Math.round(bytes / 1024)} KB`;
    }
}
