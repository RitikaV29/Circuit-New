import Papa from 'papaparse';
import type { ColumnConfig } from '@/type/importExport.types';

export const exportCSV = (data: any[], columns: ColumnConfig[], filename: string) => {
  const fields = columns.map(col => col.label);

  // Map data to selected columns with labels as headers
  const mappedData = data.map(row => {
    const newRow: Record<string, any> = {};
    columns.forEach(col => {
      newRow[col.label] = row[col.key] ?? "";
    });
    return newRow;
  });

  // Always pass `fields` so template downloads (data = []) still include the header row
  const csv = Papa.unparse({ fields, data: mappedData });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};