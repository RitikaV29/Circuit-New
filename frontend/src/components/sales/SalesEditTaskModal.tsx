import React, { useState } from "react";
import type { SalesTask } from "../../pages/Sales/TasksList";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { toast } from "react-toastify";
import { updateSalesRep } from "@/services/salesRepServices";

type EditTaskData = SalesTask & {
  description?: string;
  category?: string;
  team?: string;
  lead?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  dueTime?: string;
  reminderDateTime?: string;
  expectedDealValue?: number;
  opportunityStage?: string;
  probability?: number;
  closingDate?: string;
  region?: string;
  communicationType?: string;
  meetingMode?: "Online" | "Offline" | "";
  meetingLocation?: string;
  meetingLink?: string;
  completionNotes?: string;
  outcome?: string;
  reasonForDelay?: string;
  visibility?: string;
  tags?: string[];
  attachments: any[];
};

interface Props {
  editModalOpen: boolean;
  taskToEdit: EditTaskData | null;
  setTaskToEdit: React.Dispatch<React.SetStateAction<SalesTask | null>>;
  setEditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleEditSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  salesReps: any[];
  getRepName: (id: string) => string;
  customers?: any[];
  teams?: any[];
  accounts: any[];
  accountsLoading: boolean;
}

const SalesEditTaskModal: React.FC<Props> = ({
  editModalOpen,
  taskToEdit,
  setTaskToEdit,
  setEditModalOpen,
  handleEditSubmit,
  salesReps,
  accounts,
  accountsLoading,
  getRepName,
  customers = [],
  teams = [],
}) => {
  const [newAttachments, setNewAttachments] = useState<File[]>([]);
  const [addingOption, setAddingOption] = useState<
    "team" | "salesTerritory" | null
  >(null);

  const [newOptionValue, setNewOptionValue] = useState("");
  const [isSavingOption, setIsSavingOption] = useState(false);

  const { auth } = useAuth();
  const queryClient = useQueryClient();
  const handleAddRepOption = async (field: "team" | "salesTerritory") => {
    const value = newOptionValue.trim();

    if (!selectedRep?._id) {
      toast.error("Please select a Sales Rep first");
      return;
    }

    if (!value) {
      toast.error("Please enter a value");
      return;
    }

    const existingValues: string[] = selectedRep[field] ?? [];

    if (
      existingValues.some((item) => item.toLowerCase() === value.toLowerCase())
    ) {
      toast.info("This value already exists");
      return;
    }

    try {
      setIsSavingOption(true);

      await updateSalesRep(
        selectedRep._id,
        { [field]: [...existingValues, value] },
        auth.slug || "default-tenant",
      );

      await queryClient.invalidateQueries({
        queryKey: ["salesReps", auth.slug],
      });

      if (field === "team") {
        updateField("team", value);
      } else {
        updateField("region", value);
      }

      setNewOptionValue("");
      setAddingOption(null);

      toast.success("Added successfully!");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to add option");
    } finally {
      setIsSavingOption(false);
    }
  };
  console.log(accounts[0]);
  //  const selectedRep = salesReps.find(
  //   (rep) => rep.memberId?._id === taskToEdit?.assignedTo
  // );
  // console.log(selectedRep)
  // const availableTeams = selectedRep?.team || [];

  const selectedRep = salesReps.find((rep: any) => {
    const repId = rep.memberId?._id || rep.memberId || rep._id;

    return String(repId) === String(taskToEdit?.assignedTo);
  });

  const availableTeams = selectedRep?.team ?? [];
  const availableTerritories = selectedRep?.salesTerritory ?? [];

  const selectedAccount = accounts.find(
    (account) => account._id === taskToEdit?.customer,
  );

  const contactName = selectedAccount?.primaryContact
    ? `${selectedAccount.primaryContact.firstName || ""} ${
        selectedAccount.primaryContact.lastName || ""
      }`.trim()
    : "";

  const contactPhone = selectedAccount?.primaryContact?.phone
    ? `${selectedAccount.primaryContact.phone.countryCode || ""} ${
        selectedAccount.primaryContact.phone.number || ""
      }`.trim()
    : "";

  const contactEmail = selectedAccount?.primaryContact?.email || "";

  const updateField = (field: keyof EditTaskData, value: any) => {
    setTaskToEdit((prev) =>
      prev ? ({ ...prev, [field]: value } as SalesTask) : null,
    );
  };

  const closeModal = () => {
    setEditModalOpen(false);
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setNewAttachments((prev) => [...prev, ...Array.from(e.target.files!)]);
    }

    e.target.value = "";
  };
  const removeNewAttachment = (index: number) => {
    setNewAttachments((prev) => prev.filter((_, i) => i !== index));
  };
  const removeExistingAttachment = (index: number) => {
    const updatedAttachments = [...(taskToEdit?.attachments || [])];

    updatedAttachments.splice(index, 1);

    updateField("attachments", updatedAttachments);
  };
  if (!taskToEdit) return null;

  const isOverdue =
    taskToEdit.dueDate &&
    new Date(taskToEdit.dueDate) < new Date() &&
    taskToEdit.status !== "Completed";

  return (
    <dialog className={`modal ${editModalOpen ? "modal-open" : ""}`}>
     <div className="modal-box max-w-6xl max-h-[90vh] overflow-hidden p-0 flex flex-col">
         <div className="shrink-0 bg-base-100 border-b border-base-300 px-6 py-4 flex items-center justify-between">

    <div>
      <h3 className="text-xl font-bold">
        Edit Task
      </h3>
      <p className="text-sm text-base-content/60 mt-1">
        Update task details and manage progress
      </p>
    </div>

    <button
      type="button"
      onClick={closeModal}
      className="btn btn-sm btn-circle btn-ghost text-lg"
    >
      ✕
    </button>

  </div>

        <form onSubmit={handleEditSubmit}  className="space-y-6 p-6 overflow-y-auto flex-1 min-h-0">
          {/* BASIC DETAILS */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
          <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
  <span className="w-1 h-5 rounded-full bg-primary"></span>
  Basic Details
</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="form-control">
                <label className="label">Task Title</label>
                <input
                 className="input input-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.title || ""}
                  onChange={(e) => updateField("title", e.target.value)}
                  required
                />
              </div>

              <div className="form-control">
                <label className="label">Task Type</label>
                <select
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.type || ""}
                  onChange={(e) => updateField("type", e.target.value)}
                >
                  <option value="">Select Type</option>
                  {[
                    "Lead Follow-up",
                    "Client Meeting",
                    "Demo",
                    "Quotation",
                    "Proposal Submission",
                    "Contract Negotiation",
                    "Payment Collection",
                    "Upselling",
                    "Customer Visit",
                    "Other",
                  ].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text font-medium">Task Category</span>
                </label>

                <select
                  value={taskToEdit?.category || ""}
                  onChange={(e) => updateField("category", e.target.value)}
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                >
                  <option value="">-Select Category-</option>
                  <option value="Pre-Sales">Pre-Sales</option>
                  <option value="Post-Sales">Post-Sales</option>
                  <option value="Support">Support</option>
                </select>
              </div>

              <div className="form-control">
                <label className="label">Priority</label>
                <select
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.priority || "Medium"}
                  onChange={(e) => updateField("priority", e.target.value)}
                >
                  {["Low", "Medium", "High", "Urgent"].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="form-control">
                <label className="label">Status</label>
                <select
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.status || "Pending"}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  {[
                    "Pending",
                    "In Progress",
                    "On Hold",
                    "Completed",
                    "Cancelled",
                  ].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="form-control">
                <label className="label">Description</label>
                <textarea
                 className="textarea textarea-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.description || ""}
                  onChange={(e) => updateField("description", e.target.value)}
                />
              </div>
            </div>
          </section>

        

          {/* ASSIGNMENT */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
            <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-primary"></span>
              Assignment
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-control">
                <label className="label">Assigned To</label>
                <select
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.assignedTo || ""}
                  onChange={(e) => {
                    const repId = e.target.value;

                    setTaskToEdit((prev) =>
                      prev ? { ...prev, assignedTo: repId, team: "" } : prev,
                    );
                  }}
                >
                  <option value="">Select Employee</option>
                  {salesReps.map((rep: any) => {
                    const id = rep.memberId?._id || rep._id;
                    const name =
                      rep.fullName || rep.memberId?.name || "Unknown";

                    return (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* <div className="form-control">
                <label className="label">Team</label>
             <select
             className="select select-bordered"
  value={taskToEdit?.team || ""}
  onChange={(e) =>
    setTaskToEdit((prev) =>
      prev ? { ...prev, team: e.target.value } : prev
    )
  }
  disabled={!selectedRep}
>
  <option value="">Select Team</option>

  {availableTeams.map((team: string) => (
    <option key={team} value={team}>
      {team}
    </option>
  ))}
</select>
              </div> */}

              <div>
                <label className="label py-1">
                  <span className="label-text font-medium">Team</span>
                </label>

                <div className="flex gap-2">
                  <select
                    value={taskToEdit?.team || ""}
                    onChange={(e) => updateField("team", e.target.value)}
                    className="select select-bordered w-full focus:outline-none focus:border-primary"
                    disabled={!taskToEdit?.assignedTo}
                  >
                    <option value="">- Select Team -</option>

                    {availableTeams.map((team: string) => (
                      <option key={team} value={team}>
                        {team}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="btn btn-outline whitespace-nowrap"
                    disabled={!taskToEdit?.assignedTo}
                    onClick={() => {
                      setAddingOption("team");
                      setNewOptionValue("");
                    }}
                  >
                    + Add New
                  </button>
                </div>

                {addingOption === "team" && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newOptionValue}
                      onChange={(e) => setNewOptionValue(e.target.value)}
                      placeholder="Enter team name"
                      className="input input-bordered min-w-0 flex-1"
                    />

                    <button
                      type="button"
                      disabled={isSavingOption}
                      onClick={() => handleAddRepOption("team")}
                      className="btn btn-primary btn-sm"
                    >
                      {isSavingOption ? "Saving..." : "Save"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAddingOption(null);
                        setNewOptionValue("");
                      }}
                      className="btn btn-ghost btn-sm"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="label py-1">
                  <span className="label-text font-medium">
                    Sales Territory / Region
                  </span>
                </label>

                <div className="flex gap-2">
                  <select
                    value={taskToEdit?.region || ""}
                    onChange={(e) => updateField("region", e.target.value)}
                    className="select select-bordered w-full focus:outline-none focus:border-primary"
                    disabled={!taskToEdit?.assignedTo}
                  >
                    <option value="">- Select Territory -</option>

                    {availableTerritories.map((territory: string) => (
                      <option key={territory} value={territory}>
                        {territory}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="btn btn-outline whitespace-nowrap"
                    disabled={!taskToEdit?.assignedTo}
                    onClick={() => {
                      setAddingOption("salesTerritory");
                      setNewOptionValue("");
                    }}
                  >
                    + Add New
                  </button>
                </div>

                {addingOption === "salesTerritory" && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newOptionValue}
                      onChange={(e) => setNewOptionValue(e.target.value)}
                      placeholder="Enter territory name"
                      className="input input-bordered min-w-0 flex-1"
                    />

                    <button
                      type="button"
                      disabled={isSavingOption}
                      onClick={() => handleAddRepOption("salesTerritory")}
                      className="btn btn-primary btn-sm"
                    >
                      {isSavingOption ? "Saving..." : "Save"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAddingOption(null);
                        setNewOptionValue("");
                      }}
                      className="btn btn-ghost btn-sm"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          

          {/* CUSTOMER / LEAD */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
            <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
  <span className="w-1 h-5 rounded-full bg-primary"></span>
  Customer / Lead
</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="form-control">
                <label className="label">Customer</label>
                <select
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit?.customer || ""}
                  onChange={(e) => {
                    const accountId = e.target.value;

                    setTaskToEdit((prev) =>
                      prev
                        ? {
                            ...prev,
                            customer: accountId,
                          }
                        : prev,
                    );
                  }}
                  disabled={accountsLoading}
                >
                  <option value="">
                    {accountsLoading
                      ? "Loading customers..."
                      : "Select Customer"}
                  </option>

                  {accounts.map((account) => (
                    <option key={account._id} value={account._id}>
                      {account.accountName || account.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* <div className="form-control">
                <label className="label">Lead</label>
                <input
                  className="input input-bordered"
                  value={taskToEdit.lead || ""}
                  onChange={(e) => updateField("lead", e.target.value)}
                />
              </div> */}

              <div className="form-control">
                <label className="label">Contact Person</label>
                <input
                  className="input input-bordered"
                  value={contactName}
                  readOnly
                  disabled
                />
              </div>

              <div className="form-control">
                <label className="label">Phone</label>
                <input
                  className="input input-bordered"
                  value={contactPhone}
                  readOnly
                  disabled
                />
              </div>

              <div className="form-control">
                <label className="label">Email</label>
                <input
                  className="input input-bordered"
                  value={contactEmail}
                  readOnly
                  disabled
                />
              </div>
            </div>
          </section>

         

          {/* SCHEDULING */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
           <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
  <span className="w-1 h-5 rounded-full bg-primary"></span>
  Scheduling
</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  ["startDate", "Start Date", "date"],
                  ["dueDate", "Due Date", "date"],
                  ["dueTime", "Due Time", "time"],
                  ["reminderDateTime", "Reminder", "datetime-local"],
                  ["followUpDate", "Follow-up Date", "date"],
                ] as const
              ).map(([field, label, type]) => (
                <div className="form-control" key={field}>
                  <label className="label">{label}</label>
                  <input
                    type={type}
                    className="input input-bordered w-full focus:outline-none focus:border-primary"
                    value={(taskToEdit[field] as string) || ""}
                    onChange={(e) => updateField(field, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </section>

         

          {/* SALES DETAILS */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
            <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-primary"></span>
              Sales Details
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="form-control">
                <label className="label">Expected Deal Value (₹)</label>
                <input
                  type="number"
                  min="0"
                  className="input input-bordered w-full focus:outline-none focus:border-primary"
                  value={
                    taskToEdit.expectedDealValue ?? taskToEdit.dealValue ?? 0
                  }
                  onChange={(e) =>
                    updateField("expectedDealValue", Number(e.target.value))
                  }
                />
              </div>

              <div className="form-control">
                <label className="label">Opportunity Stage</label>
                <select
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                  value={
                    taskToEdit.opportunityStage || taskToEdit.stage || "N/A"
                  }
                  onChange={(e) =>
                    updateField("opportunityStage", e.target.value)
                  }
                >
                  {[
                    "N/A",
                    "New Lead",
                    "Qualified",
                    "Proposal Sent",
                    "Negotiation",
                    "Won",
                    "Lost",
                  ].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="form-control">
                <label className="label">Probability (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="input input-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.probability ?? 0}
                  onChange={(e) =>
                    updateField("probability", Number(e.target.value))
                  }
                />
              </div>

              <div className="form-control">
                <label className="label">Closing Date</label>
                <input
                  type="date"
                  className="input input-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.closingDate || ""}
                  onChange={(e) => updateField("closingDate", e.target.value)}
                />
              </div>

              <div className="form-control">
                <label className="label">Region</label>
                <input
                  className="input input-bordered w-full focus:outline-none focus:border-primary"
                  value={taskToEdit.region || ""}
                  onChange={(e) => updateField("region", e.target.value)}
                />
              </div>
            </div>
          </section>

        

          {/* COMMUNICATION */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
            <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-primary"></span>
              Communication
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text font-medium">
                    Communication Type
                  </span>
                </label>

                <select
                  value={taskToEdit?.communicationType || ""}
                  onChange={(e) =>
                    updateField("communicationType", e.target.value)
                  }
                  className="select select-bordered w-full focus:outline-none focus:border-primary"
                >
                  <option value="">-Select Type-</option>
                  <option value="Call">Call</option>
                  <option value="Email">Email</option>
                  <option value="Meeting">Meeting</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Visit">Visit</option>
                </select>
              </div>

              <div className="form-control">
                <label className="label">Meeting Mode</label>
                <select
                  className="select select-bordered focus:outline-none focus:border-primary"
                  value={taskToEdit.meetingMode || ""}
                  onChange={(e) => updateField("meetingMode", e.target.value)}
                >
                  <option value="">Select Mode</option>
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                </select>
              </div>

              {taskToEdit.meetingMode === "Online" && (
                <div className="form-control">
                  <label className="label">Meeting Link</label>
                  <input
                    type="url"
                    className="input input-bordered focus:outline-none focus:border-primary"
                    value={taskToEdit.meetingLink || ""}
                    onChange={(e) => updateField("meetingLink", e.target.value)}
                  />
                </div>
              )}

              {taskToEdit.meetingMode === "Offline" && (
                <div className="form-control">
                  <label className="label">Meeting Location</label>
                  <input
                    className="input input-bordered focus:outline-none focus:border-primary"
                    value={taskToEdit.meetingLocation || ""}
                    onChange={(e) =>
                      updateField("meetingLocation", e.target.value)
                    }
                  />
                </div>
              )}
            </div>
          </section>

        

          {/* PROGRESS & OUTCOME */}
          <section className="bg-base-200/40 border border-base-300 rounded-xl p-5">
            <h4 className="text-base font-semibold text-base-content mb-4 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-primary"></span>
              Progress & Outcome
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="font-medium text-sm">
                    Progress Percentage: {taskToEdit?.progress ?? 0}%
                  </label>
                </div>

                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={taskToEdit?.progress ?? 0}
                  onChange={(e) =>
                    updateField("progress", Number(e.target.value))
                  }
                  className="range range-primary w-full"
                />

                <div className="flex justify-between text-xs text-base-content/60">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              <div className="form-control">
                <label className="label">Outcome</label>
                <input
                  className="input input-bordered focus:outline-none focus:border-primary"
                  value={taskToEdit.outcome || ""}
                  onChange={(e) => updateField("outcome", e.target.value)}
                />
              </div>

              <div className="form-control">
                <label className="label">Visibility</label>
                <select
                  className="select select-bordered focus:outline-none focus:border-primary"
                  value={taskToEdit.visibility || "Private"}
                  onChange={(e) => updateField("visibility", e.target.value)}
                >
                  <option value="Private">Private</option>
                  <option value="Team">Team</option>
                  <option value="Public">Public</option>
                </select>
              </div>

              <div className="form-control w-full md:col-span-2 lg:col-span-3">
                <label className="label">Completion Notes</label>
                <textarea
                  className="textarea textarea-bordered w-full min-h-28 focus:outline-none focus:border-primary"
                  value={taskToEdit.completionNotes || ""}
                  onChange={(e) =>
                    updateField("completionNotes", e.target.value)
                  }
                /> 
              </div>

              {(taskToEdit.status === "On Hold" || isOverdue) && (
                <div className="form-control w-full md:col-span-2 lg:col-span-3">
                  <label className="label">Reason for Delay</label>
                  <textarea
                    className="textarea textarea-bordered w-full min-h-28 focus:outline-none focus:border-primary"
                    value={taskToEdit.reasonForDelay || ""}
                    onChange={(e) =>
                      updateField("reasonForDelay", e.target.value)
                    }
                  />
                </div>
              )}

              {/* <div className="form-control md:col-span-2 lg:col-span-3">
                <label className="label">Tags (comma separated)</label>
                <input
                  className="input input-bordered"
                  value={(taskToEdit.tags || []).join(", ")}
                  onChange={(e) =>
                    updateField(
                      "tags",
                      e.target.value.split(",").map((tag) => tag.trim())
                    )
                  }
                />
              </div> */}

              <div>
                <label className="label py-1">
                  <span className="label-text font-medium">Tags</span>
                </label>

                <div className="flex flex-wrap gap-2">
                  {[
                    "Hot Lead",
                    "VIP Client",
                    "Renewal",
                    "Upsell",
                    "Payment Pending",
                  ].map((tag) => {
                    const selectedTags = taskToEdit?.tags || [];
                    const isSelected = selectedTags.includes(tag);

                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const updatedTags = isSelected
                            ? selectedTags.filter((item) => item !== tag)
                            : [...selectedTags, tag];

                          updateField("tags", updatedTags);
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                          isSelected
                            ? "bg-primary text-primary-content border-primary"
                            : "bg-base-200 text-base-content border-base-300 hover:border-primary hover:text-primary"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

         

          {/* ATTACHMENTS */}
          {/* <div>
  <label className="label py-1">
    <span className="label-text font-medium">Attachments</span>
  </label>

 
  {(taskToEdit?.attachments?.length ?? 0) > 0 && ( 
    <div className="space-y-2 mb-3">
      {taskToEdit?.attachments.map((file: any, index: number) => {
        const fileName =
          typeof file === "string"
            ? file.split("/").pop()
            : file.name || file.fileName || "Attachment";

        return (
          <div
            key={index}
            className="flex items-center justify-between p-2 rounded-lg bg-base-200"
          >
            <span className="text-sm truncate">
              {fileName}
            </span>

            <button
              type="button"
              onClick={() => removeExistingAttachment(index)}
              className="btn btn-ghost btn-xs text-error"
            >
              <MdDelete size={16} />
            </button>
          </div>
        );
      })}
    </div>
  )}

  <input
    type="file"
    multiple
    onChange={handleFileChange}
    className="file-input file-input-bordered w-full"
  />

  {newAttachments.length > 0 && (
    <div className="space-y-2 mt-3">
      {newAttachments.map((file, index) => (
        <div
          key={`${file.name}-${index}`}
          className="flex items-center justify-between p-2 rounded-lg bg-base-200"
        >
          <span className="text-sm truncate">
            {file.name}
          </span>

          <button
            type="button"
            onClick={() => removeNewAttachment(index)}
            className="btn btn-ghost btn-xs text-error"
          >
            <MdDelete size={16} />
          </button>
        </div>
      ))}
    </div>
  )}
</div> */}

          {/* ACTIONS */}
          <div className="modal-action mt-6">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={closeModal}
            >
              Cancel
            </button>

            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};

export default SalesEditTaskModal;
