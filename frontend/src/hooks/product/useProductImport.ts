

export interface ImportSubmitSummary {
  succeeded: number;
  failed: number;
  errors: string[];
}

interface UseImportProductSubmitProps {
  slug?: string;
  onSuccess?: () => void | Promise<void>;
  createProduct: (formData: FormData, slug: string) => Promise<unknown>;
}

const ENUM_MAPS: Record<string, Record<string, string>> = {
  status: {
    active: "Active",
    inactive: "Inactive",
    discontinued: "Discontinued",
  },
  releaseChannel: {
    stable: "Stable",
    beta: "Beta",
    alpha: "Alpha",
  },
  licenseType: {
    "one time": "One Time",
    "one-time": "One Time",
    monthly: "Monthly",
    yearly: "Yearly",
    lifetime: "Lifetime",
  },
  activationType: {
    "license key": "License Key",
    email: "Email",
    domain: "Domain",
    device: "Device",
    "api key": "API Key",
  },
  publishStatus: {
    published: "Published",
    draft: "Draft",
    archived: "Archived",
  },
};

const normalizeImportValue = (key: string, value: unknown): string => {
  const str = String(value).trim();
  const enumMap = ENUM_MAPS[key];
  if (enumMap) {
    const matched = enumMap[str.toLowerCase()];
    if (matched) return matched;
  }
  return str;
};

export const importProductSubmit = ({
  slug,
  onSuccess,
  createProduct,
}: UseImportProductSubmitProps) => {
  const handleImportSubmit = async (
    validRows: Record<string, unknown>[]
  ): Promise<ImportSubmitSummary> => {
    const targetSlug = slug?.trim();
    if (!targetSlug) {
      throw new Error("Organization slug is missing. Please sign in again.");
    }

    const results = await Promise.allSettled(
      validRows.map((row) => {
        const formData = new FormData();
        Object.entries(row).forEach(([key, value]) => {
          if (value !== undefined && value !== null && String(value).trim() !== "") {
            formData.append(key, normalizeImportValue(key, value));
          }
        });
        return createProduct(formData, targetSlug);
      })
    );

    const errors: string[] = [];
    let succeeded = 0;

    results.forEach((res, idx) => {
      if (res.status === "fulfilled") {
        succeeded += 1;
      } else {
        const err = res.reason as { response?: { data?: { message?: string } }; message?: string };
        const msg = err?.response?.data?.message || err?.message || "Unknown error";
        errors.push(`Row ${idx + 2}: ${msg}`);
      }
    });

    if (succeeded > 0) {
      await onSuccess?.();
    }

    return {
      succeeded,
      failed: errors.length,
      errors,
    };
  };

  return {
    handleImportSubmit,
  };
};