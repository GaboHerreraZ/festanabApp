import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ImageModule } from 'primeng/image';
import { ProgressBarModule } from 'primeng/progressbar';
import { LoadingService } from '../../services/loading.service';

/** Full-screen overlay shown while `LoadingService` has pending requests. */
@Component({
    selector: 'app-loading',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ImageModule, ProgressBarModule],
    template: `
        @if (isLoading()) {
            <div class="fixed top-0 left-0 right-0 z-[99999] bg-black bg-opacity-50 h-screen flex flex-col items-center justify-center">
                <p-image src="assets/images/festanab.png" alt="Festanab" width="250" />
                <p-progressbar mode="indeterminate" class="mt-4" [style]="{ height: '6px', width: '250px' }" />
            </div>
        }
    `
})
export class Loading {
    readonly isLoading = inject(LoadingService).isLoading;
}
