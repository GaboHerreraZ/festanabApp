import { Product } from '@core/models/product';
import { createWorkbook, saveWorkbook, styleHeaderRow } from './excel';

export async function exportInventoryToExcel(products: readonly Product[]): Promise<void> {
    const workbook = await createWorkbook();
    const worksheet = workbook.addWorksheet('Inventario');

    const headers = ['Nombre', 'Cantidad', 'Precio Alquiler', 'Descripción'];
    styleHeaderRow(worksheet.addRow(headers), headers.length);

    for (const product of products) {
        const row = worksheet.addRow([product.name ?? '', product.quantity ?? 0, product.rentalPrice ?? 0, product.description ?? '']);
        row.getCell(3).numFmt = '"$"#,##0';
    }

    worksheet.columns = [{ width: 40 }, { width: 12 }, { width: 18 }, { width: 50 }];
    await saveWorkbook(workbook, `Inventario_${new Date().toISOString().slice(0, 10)}`);
}
