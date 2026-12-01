import { TestBed } from '@angular/core/testing';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { of, Subject } from 'rxjs';
import { CrudApi } from '@core/services/crud.service';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { createCrudList, CrudList } from './crud-list';

interface Thing {
    _id?: string;
    name?: string;
}

describe('createCrudList', () => {
    let api: jasmine.SpyObj<CrudApi<Thing>>;
    let notify: jasmine.SpyObj<NotificationService>;
    let confirmAccept$: Subject<void>;
    let crud: CrudList<Thing>;
    let form: FormGroup<{ name: FormControl<string> }>;

    const labels = { one: 'la cosa', saved: 'Cosa guardada', deleted: 'Cosa eliminada', loadFailed: 'No cargó' };

    beforeEach(() => {
        api = jasmine.createSpyObj<CrudApi<Thing>>('api', ['list', 'save', 'remove', 'search']);
        api.list.and.returnValue(of([{ _id: '1', name: 'uno' }]));
        api.save.and.returnValue(of({ _id: '1', name: 'uno' }));
        api.remove.and.returnValue(of(null));
        notify = jasmine.createSpyObj<NotificationService>('notify', ['success', 'error', 'warn', 'info']);
        confirmAccept$ = new Subject<void>();

        TestBed.configureTestingModule({
            providers: [
                { provide: NotificationService, useValue: notify },
                { provide: ConfirmService, useValue: { delete: () => confirmAccept$.asObservable() } }
            ]
        });

        TestBed.runInInjectionContext(() => {
            form = new FormBuilder().nonNullable.group({ name: ['', Validators.required] });
            crud = createCrudList<Thing>({ api, form, labels });
        });
    });

    it('loads the list on creation', () => {
        expect(api.list).toHaveBeenCalledTimes(1);
        expect(crud.items()).toEqual([{ _id: '1', name: 'uno' }]);
    });

    it('creating right after editing does not carry the previous _id (the old overwrite bug)', () => {
        crud.edit({ _id: '1', name: 'uno' });
        expect(crud.isEdit()).toBeTrue();
        expect(form.getRawValue()).toEqual({ name: 'uno' });

        crud.openNew();
        expect(crud.isEdit()).toBeFalse();
        form.patchValue({ name: 'nuevo' });
        crud.save();

        expect(api.save).toHaveBeenCalledWith({ name: 'nuevo', _id: undefined });
    });

    it('saving an edited item keeps its _id and refreshes the list', () => {
        crud.edit({ _id: '1', name: 'uno' });
        form.patchValue({ name: 'uno editado' });
        crud.save();

        expect(api.save).toHaveBeenCalledWith({ name: 'uno editado', _id: '1' });
        expect(api.list).toHaveBeenCalledTimes(2);
        expect(notify.success).toHaveBeenCalledWith(labels.saved);
        expect(crud.dialogVisible()).toBeFalse();
    });

    it('does not call the API with an invalid form', () => {
        crud.openNew();
        crud.save();

        expect(api.save).not.toHaveBeenCalled();
        expect(form.controls.name.touched).toBeTrue();
    });

    it('removes only after the confirm is accepted', () => {
        crud.remove({ _id: '1', name: 'uno' }, 'uno');
        expect(api.remove).not.toHaveBeenCalled();

        confirmAccept$.next();

        expect(api.remove).toHaveBeenCalledWith('1');
        expect(notify.success).toHaveBeenCalledWith(labels.deleted);
    });
});
