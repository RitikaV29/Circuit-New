import * as XLSX from 'xlsx';
import type { ColumnConfig } from '@/type/importExport.types';

export const exportExcel = (data: any[], columns: ColumnConfig[], filename: string) => {
  // Map data to selected columns with labels as headers
  const mappedData = data.map(row => {
    const newRow: any = {};
    columns.forEach(col => {
      newRow[col.label] = row[col.key] ?? "";
    });
    return newRow;
  });

  const worksheet = XLSX.utils.json_to_sheet(mappedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

// import * as XLSX from 'xlsx';
// import type { ColumnConfig } from '@/type/importExport.types';

// export const exportExcel = (
//   data: any[],
//   columns: ColumnConfig[],
//   filename: string
// ) => {
//   const mappedData: any[] = [];

//   data.forEach((order) => {
//     const items = order.items || [];

//     // If order has products, create a separate row for each product
//     if (items.length > 0) {
//       items.forEach((item: any) => {
//         const newRow: Record<string, any> = {};

//         columns.forEach((col) => {
//           const productFields = [
//             "productName",
//             "productCode",
//             "productType",
//             "sku",
//             "quantity",
//             "unitPrice",
//             "discountPct",
//             "taxPct",
//             "lineSubtotal",
//             "lineTotal",
//           ];

//           if (productFields.includes(col.key)) {
//             newRow[col.label] =
//               item[col.key] ??
//               item.productId?.[col.key] ??
//               "";
//           } else {
//             newRow[col.label] = order[col.key] ?? "";
//           }
//         });

//         mappedData.push(newRow);
//       });
//     } else {
//       const newRow: Record<string, any> = {};

//       columns.forEach((col) => {
//         newRow[col.label] = order[col.key] ?? "";
//       });

//       mappedData.push(newRow);
//     }
//   });

//   console.log("Final Excel Data:", mappedData);

//   const worksheet = XLSX.utils.json_to_sheet(mappedData);
//   const workbook = XLSX.utils.book_new();

//   XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');
//   XLSX.writeFile(workbook, `${filename}.xlsx`);
// };
