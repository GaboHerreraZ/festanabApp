import { computed, DestroyRef, inject, Signal, signal, WritableSignal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, catchError, of, switchMap } from 'rxjs';
import { CrudApi } from '@core/services/crud.service';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

export interface CrudLabels {
    /** Noun with article, used by the delete confirm: "¿Está seguro de eliminar el cliente: X?" */
    one: string;
    saved: string;
    deleted: string;
    loadFailed: string;
}

export interface CrudListOptions<T extends { _id?: string }> {
    api: CrudApi<T>;
    /** Dialog form; its raw value is the entity payload unless `fromForm` says otherwise. */
    form: FormGroup;
    labels: CrudLabels;
    /** Map an entity into the form's shape before editing (defaults to the entity itself). */
    toForm?: (item: T) => object;
    /** Map the form's raw value into the entity payload (defaults to the raw value). */
    fromForm?: (raw: Record<string, unknown>) => Partial<T>;
}

export interface CrudList<T> {
    items: Signal<T[]>;
    dialogVisible: WritableSignal<boolean>;
    isEdit: Signal<boolean>;
    openNew(): void;
    edit(item: T): void;
    save(): void;
    remove(item: T, name?: string): void;
    refresh(): void;
}

/**
 * List + dialog + save + delete for a catalog entity, with the toasts and the confirm built in.
 * Call it in an injection context (field initializer): it injects the notification and confirm
 * services and binds the subscriptions to the component's `DestroyRef`.
 */
export function createCrudList<T extends { _id?: string }>({ api, form, labels, toForm, fromForm }: CrudListOptions<T>): CrudList<T> {
    const notify = inject(NotificationService);
    const confirm = inject(ConfirmService);
    const destroyRef = inject(DestroyRef);

    const refresh$ = new BehaviorSubject<void>(undefined);
    const editing = signal<T | null>(null);
    const dialogVisible = signal(false);

    const items = toSignal(
        refresh$.pipe(
            switchMap(() =>
                api.list().pipe(
                    catchError(() => {
                        notify.error(labels.loadFailed);
                        return of([] as T[]);
                    })
                )
            )
        ),
        { initialValue: [] as T[] }
    );

    return {
        items,
        dialogVisible,
        isEdit: computed(() => editing() !== null),
        refresh: () => refresh$.next(),

        openNew() {
            form.reset();
            editing.set(null);
            dialogVisible.set(true);
        },

        edit(item) {
            form.reset();
            form.patchValue(toForm ? toForm(item) : item);
            editing.set(item);
            dialogVisible.set(true);
        },

        save() {
            if (form.invalid) {
                form.markAllAsTouched();
                return;
            }

            const raw = form.getRawValue() as Record<string, unknown>;
            const entity = { ...(fromForm ? fromForm(raw) : (raw as Partial<T>)), _id: editing()?._id } as T;

            api.save(entity)
                .pipe(takeUntilDestroyed(destroyRef))
                .subscribe(() => {
                    notify.success(labels.saved);
                    dialogVisible.set(false);
                    refresh$.next();
                });
        },

        remove(item, name) {
            confirm
                .delete(labels.one, name)
                .pipe(
                    switchMap(() => api.remove(item._id!)),
                    takeUntilDestroyed(destroyRef)
                )
                .subscribe(() => {
                    notify.success(labels.deleted);
                    refresh$.next();
                });
        }
    };
}
