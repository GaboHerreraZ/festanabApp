import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, switchMap } from 'rxjs';
import { PanelModule } from 'primeng/panel';
import { DividerModule } from 'primeng/divider';
import { ImageModule } from 'primeng/image';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { LongDatePipe } from '@shared/pipes/long-date.pipe';
import { EventsService } from '../events/events.service';

interface QuotationSection {
    _id: string;
    name: string;
    description: SafeHtml;
}

/** Public page: the quote a customer receives by link (`/customer-quotation/:id`, no session). */
@Component({
    selector: 'app-customer-quotation',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, PanelModule, DividerModule, ImageModule, CopPipe, LongDatePipe],
    templateUrl: './customer-quotation.html'
})
export class CustomerQuotation {
    private readonly eventService = inject(EventsService);
    private readonly route = inject(ActivatedRoute);
    private readonly sanitizer = inject(DomSanitizer);

    readonly quote = toSignal(
        this.route.paramMap.pipe(
            map((params) => params.get('id')),
            filter((id): id is string => !!id),
            switchMap((id) => this.eventService.getCustomerQuote(id))
        ),
        { initialValue: null }
    );

    /** Only the client-facing sections, with line breaks rendered as HTML. */
    readonly sections = computed<QuotationSection[]>(() =>
        (this.quote()?.detail.section ?? []).filter((section) => section.type === 'client').map((section) => ({ _id: section._id, name: section.name, description: this.sanitizer.bypassSecurityTrustHtml(section.description.replace(/\n/g, '<br>')) }))
    );
}
