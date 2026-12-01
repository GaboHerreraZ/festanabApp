import { inject, Injectable } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Setting } from '@core/models/setting';

/** The surcharge-rate singleton (`setting/setting`). Modules and service types have their own services. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
    readonly PATH = 'setting';

    private readonly api = inject(ApiService);

    getSettings() {
        return this.api.get<Setting>(`${this.PATH}/setting`);
    }

    updateSettings(settings: Setting) {
        return this.api.post<Setting>(`${this.PATH}/setting`, { ...settings });
    }
}
