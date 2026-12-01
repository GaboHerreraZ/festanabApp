import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { InputTextModule } from 'primeng/inputtext';
import { Table } from '@shared/components/table/table';
import { FormDialog } from '@shared/components/form-dialog/form-dialog';
import { FieldError } from '@shared/components/field-error/field-error';

/** The imports every catalog page (list + toolbar + dialog form) needs. Add page-specific ones after it. */
export const CRUD_IMPORTS = [ReactiveFormsModule, ButtonModule, ToolbarModule, InputTextModule, Table, FormDialog, FieldError] as const;
