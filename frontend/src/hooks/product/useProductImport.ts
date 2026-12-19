
interface UseImportProductSubmitProps{
  slug: string;
 refreshProducts: () => void;
  createProduct: (formData: FormData, slug: string) => Promise<void>;
}

export const importProductSubmit = ({
slug,
refreshProducts,
createProduct,
}: UseImportProductSubmitProps ) =>{
  

  const handleImportSubmit = async (validRows: any[]) => {
      await Promise.all(validRows.map(row => {
        const formData = new FormData();
        Object.entries(row).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== "") formData.append(key, String(value));
        });
        return createProduct(formData as any, slug || "default-tenant");
      }));
      refreshProducts();
    };
  return{
handleImportSubmit
  }
}