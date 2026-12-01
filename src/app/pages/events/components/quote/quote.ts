import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { filter, map, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { Table } from '@shared/components/table/table';
import { sumColumns, TableFooter } from '@core/models/table-setting';
import { EventDetail, Item, Section } from '@core/models/event-detail.model';
import { IModule } from '@core/models/module';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { SettingService } from '../../../settings/settings.service';
import { EventsService } from '../../events.service';
import { AIU_UTILITY_ITEM, applyAiuRates } from './aiu';
import { adminSectionTable, clientSectionTable } from './quote-table-settings';
import { QuoteItemDialog, QuoteItemDialogMode } from './quote-item-dialog/quote-item-dialog';

const EMPTY_DETAIL: EventDetail = { _id: '', eventId: '', section: [] };

/** Quote tab: sections (client + AIU) with their items; the header totals reload through `refreshTotals()`. */
@Component({
    selector: 'app-quote',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, FormsModule, Table, ButtonModule, TextareaModule, ToolbarModule, SelectModule, QuoteItemDialog],
    templateUrl: './quote.html'
})
export class Quote {
    private readonly destroyRef = inject(DestroyRef);
    private readonly settingService = inject(SettingService);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    readonly eventService = inject(EventsService);

    readonly eventId = this.eventService.eventId$;
    readonly isCompleted = this.eventService.isEventCompleted$;

    readonly modules = toSignal(this.settingService.getAllModule(), { initialValue: [] as IModule[] });
    selectedModule: IModule | null = null;

    readonly eventDetail = signal<EventDetail>(EMPTY_DETAIL);
    readonly clientSections = computed(() => this.eventDetail().section.filter((s) => s.type === 'client'));
    readonly adminSections = computed(() => this.eventDetail().section.filter((s) => s.type === 'admin'));

    readonly dialogVisible = signal(false);
    readonly dialogMode = signal<QuoteItemDialogMode>('client');
    readonly dialogItem = signal<Item | null>(null);
    private dialogSectionId = '';

    readonly tableSettings = clientSectionTable({ edit: (sectionId, item) => this.openDialog(sectionId, item), remove: (sectionId, item) => this.deleteItem(sectionId, item) });
    readonly tableAdminSettings = adminSectionTable({ edit: (sectionId, item) => this.openDialog(sectionId, item, true) });

    constructor() {
        toObservable(this.eventId)
            .pipe(
                filter((id) => !!id),
                switchMap((id) => this.eventService.getEventById(id)),
                map((detail) => ({ ...detail, section: detail.section.map((s) => this.withFooter(s)) })),
                takeUntilDestroyed()
            )
            .subscribe((detail) => this.eventDetail.set(detail));
    }

    openDialog(sectionId: string, item: Item | null, isAdmin = false) {
        this.dialogSectionId = sectionId;
        this.dialogMode.set(!isAdmin ? 'client' : item?.name === AIU_UTILITY_ITEM ? 'utility' : 'admin');
        this.dialogItem.set(item);
        this.dialogVisible.set(true);
    }

    onDialogSave(item: Item) {
        if (this.dialogMode() === 'utility') this.saveUtility(item);
        else this.saveItem(item);
    }

    saveSection() {
        const module = this.selectedModule?.module;
        if (!module) return;

        this.eventService
            .saveSection(this.eventId(), module)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((section) => {
                this.eventDetail.update((detail) => ({ ...detail, section: [...detail.section, this.withFooter({ ...section, items: [] })] }));
                this.selectedModule = null;
                this.notify.success('Se ha guardado la sección correctamente.');
            });
    }

    deleteSection(sectionId: string) {
        this.confirm
            .delete('la sección')
            .pipe(
                switchMap(() => this.eventService.deleteSection(this.eventId(), sectionId)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(() => {
                this.eventDetail.update((detail) => ({ ...detail, section: detail.section.filter((s) => s._id !== sectionId) }));
                this.eventService.refreshTotals();
                this.notify.success('Sección eliminada correctamente.');
            });
    }

    onDescriptionChange(sectionId: string, description: string) {
        this.eventDetail.update((detail) => ({ ...detail, section: detail.section.map((s) => (s._id === sectionId ? { ...s, description } : s)) }));
    }

    saveDescription(section: Section) {
        this.eventService
            .editSectionDescription(this.eventId(), section._id, section.description)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.notify.success('Descripción actualizada correctamente.'));
    }

    private saveItem(item: Item) {
        const sectionId = this.dialogSectionId;
        this.eventService
            .saveItemSection(this.eventId(), sectionId, item)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((saved) => {
                this.updateSectionItems(sectionId, (items) => (items.some((i) => i._id === saved._id) ? items.map((i) => (i._id === saved._id ? saved : i)) : [...items, saved]));
                this.dialogVisible.set(false);
                this.eventService.refreshTotals();
                this.notify.success('Se ha guardado el item correctamente.');
            });
    }

    /** The AIU utility drives every rate line of its section; the API stores the whole recomputed section. */
    private saveUtility(utility: Item) {
        const sectionId = this.dialogSectionId;
        const section = this.eventDetail().section.find((s) => s._id === sectionId);
        if (!section) return;

        const items = applyAiuRates(
            section.items.map((i) => (i._id === utility._id ? utility : i)),
            utility.rentalPrice
        );

        this.eventService
            .updateAiuSection(sectionId, items)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.updateSectionItems(sectionId, () => items);
                this.dialogVisible.set(false);
                this.eventService.refreshTotals();
                this.notify.success('Sección AIU actualizada correctamente.');
            });
    }

    private deleteItem(sectionId: string, item: Item) {
        this.confirm
            .delete('el item', item.name)
            .pipe(
                switchMap(() => this.eventService.deleteItem(this.eventId(), sectionId, item._id)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe((deletedItemId) => {
                this.updateSectionItems(sectionId, (items) => items.filter((i) => i._id !== deletedItemId));
                this.eventService.refreshTotals();
                this.notify.success('Item eliminado correctamente');
            });
    }

    private updateSectionItems(sectionId: string, mutate: (items: Item[]) => Item[]) {
        this.eventDetail.update((detail) => ({
            ...detail,
            section: detail.section.map((s) => (s._id === sectionId ? this.withFooter({ ...s, items: mutate(s.items) }) : s))
        }));
    }

    /** Admin (AIU) sections only carry a rental total; client sections also total the cost. */
    private withFooter(section: Section): Section {
        const footer: TableFooter<Item> = sumColumns(section.items, section.type === 'admin' ? ['rentalPrice'] : ['rentalPrice', 'costPrice']);
        return { ...section, footer };
    }
}
