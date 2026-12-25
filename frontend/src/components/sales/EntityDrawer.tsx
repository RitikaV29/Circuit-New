import { useAuth } from "@/auth/useAuth";
import { updateAccount, updateContact } from "@/services/salesService";
import { useEffect, useState } from "react";
import { getSalesReps } from "@/services/salesRepServices";
import { entitySchemas } from "./schema/entitySchemas";
import { toast } from "react-toastify";

type Props = {
  open: boolean;
  mode: "view" | "edit";
  type: "contact" | "account" | "lead";
  data: any;
  onClose: () => void;
  onSave?: (data: any) => void;
};

export default function EntityDrawer({
  open,
  mode,
  type,
  data,
  onClose,
  onSave,
}: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState<any>({});
  const [editMode, setEditMode] = useState(mode === "edit");
  const isAccount = type === "account";
const isContact = type === "contact";
const [owners, setOwners] = useState<any[]>([]);
  const {auth}=useAuth();
  const slug=auth?.slug;
  const role = auth?.user?.role?.toLowerCase();

const isEmployee = role === "employee";
//  console.log("Drawer data:", data);
  // sync data when drawer opens
  // useEffect(() => {
  //   setForm(data || {});
  //   setEditMode(mode === "edit");
  // }, [data, open, mode]);
// console.log("PROP MODE:", mode);
// console.log("STATE EDITMODE:", editMode);
useEffect(() => {
  console.log("Drawer data:", data);
   setEditMode(mode === "edit");
  if (!data) return;

  if (isAccount) {
    setForm({
      ...data,
      primaryContact: data.primaryContact || {},
      phone: data.primaryContact?.phone || {},
    });
  } else {
    setForm(data);
  }

 
}, [data, open, mode]);
// useEffect(() => {
//   if (!slug || !open) return;

//   const fetchOwners = async () => {
//     try {
//       const res = await getSalesReps(slug);
//       const reps = res.data?.data || res.data || [];
//       setOwners(reps);
//     } catch (err) {
//       console.error("Failed to fetch sales reps:", err);
//     }
//   };

//   fetchOwners();
// }, [slug, open]);

useEffect(() => {
  if (!slug || !open || isEmployee) return;

  const fetchOwners = async () => {
    try {
      const res = await getSalesReps(slug);
      const reps = res.data?.data || res.data || [];
      setOwners(reps);
    } catch (err) {
      console.error("Failed to fetch sales reps:", err);
    }
  };

  fetchOwners();
}, [slug, open, isEmployee]);
  if(!slug){
    return null;
  }
  if (!open) return null;
const fullName = isAccount
  ? data?.accountName
  : data?.firstName && data?.lastName
    ? `${data.firstName} ${data.lastName}`
    : data?.name || "Unknown";
  const handleChange = (key: string, value: any) => {
    setForm((prev: any) => ({
      ...prev,
      [key]: value,
    }));
  };


const handleSave = async () => {
  if(isSaving) return;
  try {
    setIsSaving(true);
    // const payload = isAccount
    //   ? {
    //       ...form,
    //       accountOwner:
    //         typeof form.accountOwner === "object"
    //           ? form.accountOwner?._id
    //           : form.accountOwner,
    //       primaryContact: {
    //         ...form.primaryContact,
    //         phone: form.primaryContact?.phone,
    //       },
    //     }
    //   : {
    //       ...form,
    //       phone: {
    //         ...form.phone,
    //       },
    //     };
const payload = isAccount
  ? {
      ...(isEmployee
        ? (() => {
            const { accountOwner, ...accountFields } = form;
            return accountFields;
          })()
        : {
            ...form,
            accountOwner:
              typeof form.accountOwner === "object"
                ? form.accountOwner?._id
                : form.accountOwner,
          }),

      primaryContact: {
        ...form.primaryContact,
        phone: form.primaryContact?.phone,
      },
    }
  : {
      ...form,
      phone: {
        ...form.phone,
      },
    };
    const api = isAccount ? updateAccount : updateContact;

    const res = await api(slug, form._id, payload);

    const updatedData = res.data?.data;

    if (!updatedData) {
      throw new Error("Updated data not received from server");
    }

    setForm(
      isAccount
        ? {
            ...updatedData,
            primaryContact: updatedData.primaryContact || {},
            phone: updatedData.primaryContact?.phone || {},
          }
        : updatedData
    );

    onSave?.(updatedData);
    setEditMode(false);
    onClose();

    toast.success(
      `${isAccount ? "Account" : "Contact"} updated successfully!`
    );
  } catch (err: any) {
    console.error("Update failed:", err);

    toast.error(
      err.response?.data?.message || "Failed to update. Please try again."
    );
  }finally {
    setIsSaving(false);
  }
};


const getValue = (obj: any, path: string) => {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
};
const setValue = (obj: any, path: string, value: any) => {
  const keys = path.split(".");
  const newObj = { ...obj };

  let temp = newObj;

  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      temp[key] = value;
    } else {
      temp[key] = { ...temp[key] || {} };
      temp = temp[key];
    }
  });

  return newObj;
};
const title =
  type === "account"
    ? form?.accountName
    : `${form?.firstName || ""} ${form?.lastName || ""}`;
return (
  <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
    <div className="w-full max-w-2xl bg-base-100 h-full shadow-xl flex flex-col overflow-hidden">

      {/* HEADER */}
      <div className="p-4 border-b flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold">{title}</h2>

          <p className="text-sm text-gray-500">
            {isAccount
              ? form?.industry
              : form?.company}
          </p>
        </div>

        <div className="flex gap-2 items-center">
          {!editMode && (
            <button
              className="btn btn-sm btn-outline"
              onClick={() => setEditMode(true)}
            >
              Edit
            </button>
          )}

          <button
            className="btn btn-ghost btn-sm btn-circle"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </div>

      {/* ACTIONS */}
      {/* <div className="p-3 border-b flex gap-2">
        <button className="btn btn-sm btn-primary">
          Call
        </button>

        <button className="btn btn-sm btn-outline">
          Email
        </button>
      </div> */}

      {/* BODY */}
      <div className="p-4 overflow-auto flex-1">
        <div className="grid grid-cols-2 gap-4 text-sm">

          {entitySchemas[type]?.map((field: any) => (
            <FieldEdit
              key={field.key}
              isEmployee={isEmployee}
              fieldKey={field.key}
              label={field.label}
              value={getValue(form, field.key)}
               owners={owners}
              editable={editMode}
              onChange={(val: any) =>
                setForm((prev: any) =>
                  setValue(prev, field.key, val)
                )
              }
            />
          ))}

        </div>
      </div>

      {/* FOOTER */}
      {editMode && (
        <div className="p-3 border-t flex justify-end gap-2">
          <button
            className="btn btn-sm"
            // onClick={() => {
            //   setForm(data);
            //   setEditMode(false);
            // }}
            onClick={() => {
  setForm(
    isAccount
      ? {
          ...data,
          primaryContact: data?.primaryContact || {},
          phone: data?.primaryContact?.phone || {},
        }
      : data || {}
  );

  setEditMode(false);
}}
          >
            Cancel
          </button>

          <button
  className="btn btn-sm btn-primary"
  onClick={handleSave}
  disabled={isSaving}
>
  {isSaving ? (
    <>
      <span className="loading loading-spinner loading-xs"></span>
      Saving...
    </>
  ) : (
    "Save"
  )}
</button>
        </div>
      )}

    </div>
  </div>
);
}
function FieldEdit({fieldKey, label, value, editable, onChange,owners=[],isEmployee=false }: any) {
 const isDateField =
  fieldKey === "dob" ||
  label === "Created At" ||
  label === "Updated At";
  const isPhoneField =
  fieldKey === "phone.number" ||
  fieldKey === "primaryContact.phone.number" ||
  fieldKey === "altPhoneNumber";
// const isOwnerField =
//   fieldKey === "accountOwner.name" ||
//   fieldKey === "assignedRep.name";
const isAccountOwnerField = fieldKey === "accountOwner";
const isOwnerEmailField = fieldKey === "accountOwner.email";
const isAssignedRepField = fieldKey === "assignedRep";

const isOwnerField =
  isAccountOwnerField ||
  isOwnerEmailField ||
  isAssignedRepField;

const showOwnerSelect =
  (isAccountOwnerField && !isEmployee) ||
  isAssignedRepField;
  // const displayValue =
  //   isDate && value
  //     ? new Date(value).toLocaleString("en-IN", {
  //         day: "2-digit",
  //         month: "short",
  //         year: "numeric",
  //         hour: "2-digit",
  //         minute: "2-digit",
  //       })
  //   : value;

  
  // const displayValue = isOwnerField
  // ?  fieldKey === "accountOwner.email"?typeof value === "object"
  //   ? value?.name
  //   : owners.find((rep: any) => {
  //       const member = rep.memberId || rep;
  //       const memberId =
  //         typeof member === "object" ? member?._id : member;

  //       return memberId === value;
  //     })?.memberId?.name ||
  //     owners.find((rep: any) => {
  //       const member = rep.memberId || rep;
  //       const memberId =
  //         typeof member === "object" ? member?._id : member;

  //       return memberId === value;
  //     })?.name ||
  //     "-"
  // : isDateField && value
  //   ? new Date(value).toLocaleDateString("en-IN", {
  //       day: "2-digit",
  //       month: "long",
  //       year: "numeric",
  //     })
  //   : value;
  const displayValue = isOwnerField
  ? fieldKey === "accountOwner.email"
    ? value || "-"
    : typeof value === "object"
      ? value?.name || "-"
      : owners.find((rep: any) => {
          const member = rep.memberId || rep;
          const memberId =
            typeof member === "object" ? member?._id : member;
          return memberId === value;
        })?.memberId?.name ||
        owners.find((rep: any) => {
          const member = rep.memberId || rep;
          const memberId =
            typeof member === "object" ? member?._id : member;
          return memberId === value;
        })?.name ||
        "-"
  : isDateField && value
    ? new Date(value).toLocaleDateString("en-IN")
    : value;
  const accountTypeOptions = [
    "Individual",
    "Business",
    "Enterprise",
    "Distributor",
    "Retailer",
    "Partner",
  ];

  const industryOptions = [
    "Technology",
    "Finance",
    "Healthcare",
    "Manufacturing",
    "Education",
    "Retail",
    "Other",
  ];

  const countryOptions = [
    "India",
    "United States",
    "United Kingdom",
    "Canada",
    "Australia",
    "Germany",
    "France",
    "Singapore",
    "UAE",
    "Other",
  ];

  const paymentTermsOptions = [
    "Immediate",
    "Net 15",
    "Net 30",
    "Net 60",
  ];
  const leadSourceOptions = [
  "Website",
  "Referral",
  

  "Cold Call",
  
 
];

const statusOptions = [
 "Active",
    "Inactive",
    "Prospect",
    "Customer",
    "VIP",
    "Blocked",
];

const genderOptions = [
  "Male",
  "Female",
  "Other",
];
const countryCodeOptions = [
  "+91",
  "+1",
  "+44",
  "+61",
  
  "+49",
  "+33",
  "+65",
  "+971",
];
  const isSelect =
  fieldKey === "accountOwner.name" ||
fieldKey === "assignedRep.name" ||
    fieldKey === "accountType" ||
    fieldKey === "industry" ||
    fieldKey === "billingAddress.country" ||
    fieldKey === "shippingAddress.country" ||
      fieldKey === "leadSource" ||
  fieldKey === "status" ||
  fieldKey === "gender"||
  fieldKey === "phone.countryCode"||
   fieldKey === "primaryContact.phone.countryCode" ||
    fieldKey === "paymentTerms";

  const getOptions = () => {
    switch (fieldKey) {
      case "accountType":
        return accountTypeOptions;

      case "industry":
        return industryOptions;

      case "billingAddress.country":
      case "shippingAddress.country":
        return countryOptions;

      case "paymentTerms":
        return paymentTermsOptions;
      
      case "leadSource":
      return leadSourceOptions;

    case "status":
      return statusOptions;

    case "gender":
      return genderOptions;
    case "phone.countryCode":
    case "primaryContact.phone.countryCode":
       return countryCodeOptions;
      default:
        return [];
    }
  };
console.log("FIELD:", fieldKey, "VALUE:", value);

  return (
    <div className="bg-base-200 p-3 rounded-lg">
      <div className="text-xs text-gray-500">{label}</div>

     {/* {editable ? (
  <input
    className="w-full bg-transparent outline-none font-medium"
    value={value || ""}
    maxLength={10}
    onChange={(e) => {
      const val = e.target.value;

      if (/^\d*$/.test(val)) {
        onChange?.(val);
      }
    }}
  />
) : (
  <div className="font-medium break-words">
    {displayValue || "-"}
  </div>
)} */}

{editable && showOwnerSelect ? (
  <select
    className="select w-full outline-none font-medium"
    value={
      typeof value === "object"
        ? value?._id || ""
        : value || ""
    }
    onChange={(e) => {
      const selectedRep = owners.find((rep: any) => {
        const member = rep.memberId || rep;
        const memberId =
          typeof member === "object" ? member?._id : member;

        return memberId === e.target.value;
      });

      const member = selectedRep?.memberId || selectedRep;
      onChange?.(member);
    }}
  >
    <option value="">Select Owner</option>

    {owners.map((rep: any) => {
      const member = rep.memberId || rep;
      const memberId =
        typeof member === "object" ? member?._id : member;
      const memberName =
        typeof member === "object" ? member?.name : rep.name;

      if (!memberId) return null;

      return (
        <option key={memberId} value={memberId}>
          {memberName || "Unknown"}
        </option>
      );
    })}
  </select>
) : editable && !isOwnerField ? (
  isSelect ? (
    <select
      className="select w-full mt-1 outline-none font-medium"
      value={value || ""}
      onChange={(e) => onChange?.(e.target.value)}
    >
      <option value="">Select {label}</option>

      {getOptions().map((option: string) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  ) : (
    <input
      type={
        fieldKey === "dob"
          ? "date"
          : isPhoneField
          ? "tel"
          : "text"
      }
      maxLength={isPhoneField ? 10 : undefined}
      inputMode={isPhoneField ? "numeric" : undefined}
      className="w-full bg-transparent outline-none font-medium"
      value={
        fieldKey === "dob" && value
          ? new Date(value).toISOString().split("T")[0]
          : value ?? ""
      }
      onChange={(e) => {
        const newValue = isPhoneField
          ? e.target.value.replace(/\D/g, "").slice(0, 10)
          : e.target.value;

        onChange?.(newValue);
      }}
    />
  )
) : (
  <div className="font-medium break-words">
    {typeof displayValue === "object"
      ? displayValue?.name || "-"
      : displayValue || "-"}
  </div>
)}
</div>
)}