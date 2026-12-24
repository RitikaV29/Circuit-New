import type { ColumnConfig, ImportResult, ValidationError } from '@/type/importExport.types';

const normalizeHeader = (header: string) => header.trim().toLowerCase();

const findRowValue = (row: Record<string, any>, col: ColumnConfig) => {
  if (row[col.key] !== undefined) return row[col.key];
  if (row[col.label] !== undefined) return row[col.label];

  const targetKey = normalizeHeader(col.key);
  const targetLabel = normalizeHeader(col.label);
  const match = Object.keys(row).find((k) => {
    const norm = normalizeHeader(k);
    return norm === targetKey || norm === targetLabel;
  });
  return match !== undefined ? row[match] : undefined;
};

const cleanNumericString = (raw: unknown) =>
  String(raw)
    .replace(/[₹$€£,\s]/g, "")
    .trim();

export const validateImportData = (data: any[], columns: ColumnConfig[]): ImportResult => {
  const validRows: any[] = [];
  const invalidRows: any[] = [];
  const errors: ValidationError[] = [];

  data.forEach((row, index) => {
    const mappedRow: any = {};
    let rowValid = true;
    const rowNumber = index + 2; // +1 for 0-index, +1 for header row

    columns.forEach(col => {
      // Value could be under the raw key or the label from the CSV/XLSX (case/whitespace tolerant)
      const value = findRowValue(row, col);
      const isEmpty = value === undefined || value === null || String(value).trim() === "";
      mappedRow[col.key] = typeof value === "string" ? value.trim() : value;

      // Required validation
      if (col.required && isEmpty) {
        errors.push({ row: rowNumber, field: col.label, message: 'Field is required' });
        rowValid = false;
      }

      // Type validation (only if value is present)
      if (!isEmpty) {
        if (col.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())) {
          errors.push({ row: rowNumber, field: col.label, message: 'Invalid email format' });
          rowValid = false;
        }
        if (col.type === 'number') {
          const cleaned = cleanNumericString(value);
          const parsed = Number(cleaned);
          if (cleaned === "" || Number.isNaN(parsed)) {
            errors.push({ row: rowNumber, field: col.label, message: 'Must be a valid number' });
            rowValid = false;
          } else {
            mappedRow[col.key] = parsed;
          }
        }
        if (col.type === 'date' && Number.isNaN(Date.parse(String(value)))) {
          errors.push({ row: rowNumber, field: col.label, message: 'Invalid date format' });
          rowValid = false;
        }
      }
    });

    if (rowValid) {
      validRows.push(mappedRow);
    } else {
      invalidRows.push(mappedRow);
    }
  });

  return {
    validRows, invalidRows, errors, totalProcessed: data.length
  };
};