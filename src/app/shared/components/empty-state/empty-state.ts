import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The blue "nothing here yet / not available" card used by the event tabs and public pages. */
@Component({
    selector: 'app-empty-state',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="relative overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-sky-50 to-white shadow-sm p-8">
            <div class="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-blue-200/40 blur-2xl"></div>
            <div class="absolute -bottom-16 -left-10 w-48 h-48 rounded-full bg-sky-200/40 blur-2xl"></div>

            <div class="relative flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
                <div class="flex items-center justify-center w-14 h-14 rounded-full bg-blue-100 border border-blue-200 shrink-0">
                    <i [class]="icon() + ' text-blue-600 text-2xl'"></i>
                </div>
                <div class="flex flex-col">
                    <h3 class="font-semibold text-lg text-blue-900">{{ title() }}</h3>
                    <p class="text-blue-800/80 mt-1">{{ message() }}</p>
                </div>
            </div>
        </div>
    `
})
export class EmptyState {
    readonly title = input.required<string>();
    readonly message = input.required<string>();
    readonly icon = input('pi pi-info-circle');
}
