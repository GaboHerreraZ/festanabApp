import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { TabsModule } from 'primeng/tabs';
import { ButtonModule } from 'primeng/button';
import { IEmployee } from '@core/models/employee';
import { NotificationService } from '@core/services/notification';
import { EmployeeService } from '../../../employee/employee.service';
import { EventsService } from '../../events.service';
import { Labour } from './components/labour/labour';
import { EmployeeServices } from './components/employee-services/employee-services';
import { EventStaff } from './components/event-staff/event-staff';
import { EventBilling } from './components/event-billing/event-billing';

/** Work record tab of an event: staff, hours, services and the settlement. */
@Component({
    selector: 'app-work-record',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './work-record.html',
    imports: [TabsModule, CommonModule, Labour, EventBilling, EmployeeServices, EventStaff, ButtonModule]
})
export class WorkRecord {
    private readonly destroyRef = inject(DestroyRef);
    private readonly employeeService = inject(EmployeeService);
    private readonly notify = inject(NotificationService);
    readonly eventService = inject(EventsService);

    readonly tabs = [
        { id: 'staff', label: 'Personal Asignado', icon: 'pi pi-users' },
        { id: 'hours', label: 'Registro de Horas', icon: 'pi pi-calendar-clock' },
        { id: 'employee-services', label: 'Registro de Servicios', icon: 'pi pi-receipt' },
        { id: 'settlement', label: 'Liquidación', icon: 'pi pi-calculator' }
    ];

    readonly eventId = this.eventService.eventId$;
    readonly isCompleted = this.eventService.isEventCompleted$;
    readonly employees = toSignal(this.employeeService.getAllEmployee(), { initialValue: [] as IEmployee[] });

    settleEvent() {
        this.eventService
            .setEventBilling(this.eventId())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.notify.success('Evento liquidado correctamente y disponible en pestaña Liquidación.');
                this.eventService.refreshSettlement();
            });
    }
}
