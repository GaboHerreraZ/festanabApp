import { Section } from '@core/models/event-detail.model';
import { createWorkbook, saveWorkbook, styleHeaderRow } from './excel';

/** What the event header exports: its identity plus the client-facing sections. */
export interface EventExport {
    description: string;
    date: Date | string;
    time: Date | string;
    owner: string;
    sections: Section[];
}

const LOCALE = 'es-CO';

export async function exportEventToExcel(event: EventExport): Promise<void> {
    const workbook = await createWorkbook();
    const worksheet = workbook.addWorksheet('Evento');

    const info: [string, string][] = [
        ['Descripción del evento', event.description],
        ['Fecha', new Date(event.date).toLocaleDateString(LOCALE)],
        ['Hora', new Date(event.time).toLocaleTimeString(LOCALE)],
        ['Responsable', event.owner]
    ];
    for (const line of info) worksheet.addRow(line).getCell(1).font = { bold: true };
    worksheet.addRow([]);

    const headers = ['Cantidad', 'Nombre del ítem', 'Descripción', 'Responsable'];
    for (const section of event.sections) {
        worksheet.addRow([`Sección: ${section.name}`]);
        styleHeaderRow(worksheet.addRow(headers), headers.length);
        for (const item of section.items) worksheet.addRow([item.quantity, item.name, item.description, item.owner]);
        worksheet.addRow([]);
    }

    worksheet.columns = headers.map(() => ({ width: 40 }));
    await saveWorkbook(workbook, `Evento_${event.description}`);
}
