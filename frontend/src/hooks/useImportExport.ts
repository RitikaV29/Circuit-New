import { useState } from 'react';
import { toast } from 'react-toastify';
import type { ColumnConfig, ImportResult } from '@/type/importExport.types';
import { exportCSV } from '@/utils/importExport/exportCSV';
import { exportExcel } from '@/utils/importExport/exportExcel';
import { exportPDF } from '@/utils/importExport/exportPDF';
import { parseCSV, parseExcel } from '@/utils/importExport/parseFiles';
import { validateImportData } from '@/utils/importExport/validateImportData';

export const useImportExport = (moduleName: string, columns: ColumnConfig[]) => {
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const triggerExport = (data: any[], format: 'csv' | 'xlsx' | 'pdf', selectedColumnKeys: string[]) => {
    console.log("Selected Columns:", selectedColumnKeys);
  console.log("First Order:", data[0]);
  console.log("First Order Items:", data[0]?.items);

    setIsExporting(true);
    try {
      const exportCols = columns.filter(c => selectedColumnKeys.includes(c.key));
      const filename = `${moduleName}_Export_${new Date().toISOString().split('T')[0]}`;
      
      if (format === 'csv') exportCSV(data, exportCols, filename);
      else if (format === 'xlsx') exportExcel(data, exportCols, filename);
      else if (format === 'pdf') exportPDF(data, exportCols, filename, `${moduleName} Export`);
      
      toast.success(`${moduleName} exported successfully to ${format.toUpperCase()}`);
    } catch (error) {
      console.error(error);
      toast.error('Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadTemplate = () => {
    exportCSV([], columns, `${moduleName}_Import_Template`);
    toast.info('Template downloaded');
  };

  const processImportFile = async (file: File): Promise<ImportResult | null> => {
    setIsImporting(true);
    try {
      let rawData: any[] = [];
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.csv')) {
        rawData = await parseCSV(file);
      } else if (lowerName.endsWith('.xlsx')) {
        rawData = await parseExcel(file);
      } else {
        throw new Error("Unsupported file format");
      }

      const validationResult = validateImportData(rawData, columns);
      return validationResult;
    } catch (error: any) {
      toast.error(error.message || 'Failed to parse file');
      return null;
    } finally {
      setIsImporting(false);
    }
  };

  const finalizeImport = async (
    validData: any[],
    options: any,
    uploadFn: (data: any[]) => Promise<void | { succeeded: number; failed: number; errors?: string[] }>
  ) => {
    setIsImporting(true);
    try {
      const summary = await uploadFn(validData); // User-provided API call function

      if (summary && typeof summary.succeeded === 'number') {
        if (summary.succeeded === 0 && summary.failed > 0) {
          const detail = summary.errors?.[0] ? ` (${summary.errors[0]})` : '';
          throw new Error(`All ${summary.failed} records failed to import${detail}`);
        }
        if (summary.failed > 0) {
          toast.warning(
            `Imported ${summary.succeeded} records, ${summary.failed} failed.${
              summary.errors?.[0] ? ` First error: ${summary.errors[0]}` : ''
            }`
          );
          return;
        }
        toast.success(`Successfully imported ${summary.succeeded} records!`);
        return;
      }

      toast.success(`Successfully imported ${validData.length} records!`);
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        'Failed to save imported records to database';
      toast.error(message);
      throw new Error(message);
    } finally {
      setIsImporting(false);
    }
  };

  return {
    triggerExport, downloadTemplate, processImportFile, finalizeImport,
    isImporting, isExporting
  };
};