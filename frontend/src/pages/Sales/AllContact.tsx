import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import {
  MdSearch,
  MdAdd,
  MdMoreVert,
  MdFilterList,

  MdPerson,
  MdEmail,
  MdPhone,
  MdEdit,
  MdDelete,
  MdAssignmentInd,
} from "react-icons/md";
import { deleteContact, getAllContacts } from "@/services/salesService";
import { useAuth } from "@/auth/useAuth";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import EntityDrawer from "@/components/sales/EntityDrawer";
import { getSalesReps } from "@/services/salesRepServices";
import { PageHeader, StatsGrid } from "@/components/common";

/* ─────────────────────────── types ─────────────────────────── */
export interface Contact {
  id: string;
  name: string;
  designation: string;
  email: string;
  phoneNumber: string;
  company: string;
  leadSource: string;
  city: string;
  status: "Active" | "Inactive" | "Prospect" | "Customer" | "VIP" | "Blocked";
  assignedRep: string;
  lastActivity: string;
  createdDate: string;
  avatarUrl?: string;
}

/* ─────────────────────────── component ─────────────────────── */
export default function ContactsDashboard() {
  const navigate = useNavigate();

  // State
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [ownerFilter, setOwnerFilter] = useState("All");
  const [rawContacts, setRawContacts] = useState<any[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("view");
  const [drawerType] = useState("contact");
  const [selectedContact, setSelectedContact] = useState<any>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [rowSelection, setRowSelection] = useState({});
  const [sorting, setSorting] = useState<SortingState>([]);
  const { auth } = useAuth();
  const slug = auth?.slug;
 const role = auth?.user?.role?.toLowerCase();

const isEmployee = role === "employee";
const canManageContacts = ["owner", "admin", "manager"].includes(role || "");
  useEffect(() => {
    if (!slug) return;

    fetchContacts();
  }, [slug]);
  // const { data: repsData } = useQuery({
  //   queryKey: ["salesReps", auth.slug],
  //   queryFn: () => getSalesReps(auth.slug || "default-tenant"),
  // });

  // const salesReps = useMemo(() => {
  //   return repsData?.data || [];
  // }, [repsData]);
  const { data: repsData } = useQuery({
  queryKey: ["salesReps", slug],
  queryFn: () => getSalesReps(slug!),
  enabled: !!slug && !isEmployee,
});

const salesReps = useMemo(() => {
  return repsData?.data || [];
}, [repsData]);
  console.log("Sales Reps:", salesReps);
 

  const fetchContacts = async () => {
  try {
    if (contacts.length > 0) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }

    const response = await getAllContacts(slug);
    setRawContacts(response.data.data);

    const mapped = response.data.data.map((c: any) => ({
      id: c._id,
      name: `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(),
      designation: c.designation ?? "",
      email: c.email ?? "",
      phoneNumber: c.phone?.number ?? "",
      company: c.company || "-",
      leadSource: c.leadSource ?? "-",
      city: c.address?.city ?? "",
      status: c.status ?? "Active",
      assignedRep: c.assignedRep?.name ?? "",
      lastActivity: c.updatedAt ?? "",
      createdDate: c.createdAt ?? "",
    }));

    setContacts(mapped);
  } catch (err) {
    console.error("Failed to fetch contacts:", err);
  } finally {
    setLoading(false);
    setIsRefreshing(false);
  }
};
  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "This contact will be permanently deleted!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    });

    if (!result.isConfirmed) return;

    try {
      await deleteContact(slug, id);

      setContacts((prev) => prev.filter((c) => c.id !== id));

      toast.success("Contact deleted successfully.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete contact. Please try again.");
    }
  };
  const handleRowClick = (row: any) => {
    const raw = rawContacts.find((c) => c._id === row.original.id);

    setSelectedContact(raw);
    setDrawerMode("view");
    setDrawerOpen(true);
  };

  // const handleBulkDelete = async () => {
  //   const selectedIds = table
  //     .getSelectedRowModel()
  //     .rows.map((row) => row.original.id);

  //   if (selectedIds.length === 0) return;

  //   const result = await Swal.fire({
  //     title: "Delete selected contacts?",
  //     text: `You are deleting ${selectedIds.length} contacts`,
  //     icon: "warning",
  //     showCancelButton: true,
  //     confirmButtonColor: "#d33",
  //     cancelButtonColor: "#3085d6",
  //     confirmButtonText: "Yes, delete all!",
  //   });

  //   if (!result.isConfirmed) return;

  //   try {
  //     // Option A: loop delete (safe if no bulk API)
  //     await Promise.all(selectedIds.map((id) => deleteContact(slug, id)));

  //     setContacts((prev) => prev.filter((c) => !selectedIds.includes(c.id)));

  //     setRowSelection({}); // clear selection

  //     toast.success("Contacts deleted successfully");
  //   } catch (err) {
  //     console.error(err);
  //     toast.error("Bulk delete failed");
  //   }
  // };
  // Stats Calculation
  
  const handleBulkDelete = async () => {
  const selectedIds = table
    .getSelectedRowModel()
    .rows.map((row) => row.original.id);

  if (selectedIds.length === 0) return;

  try {
    await Promise.all(selectedIds.map((id) => deleteContact(slug, id)));

    setContacts((prev) =>
      prev.filter((c) => !selectedIds.includes(c.id))
    );

    setRowSelection({});
    setBulkDeleteModalOpen(false);

    toast.success("Contacts deleted successfully");
  } catch (err) {
    console.error(err);
    toast.error("Bulk delete failed");
  }
};
  const stats = useMemo(() => {
    return {
      total: contacts.length,
      active: contacts.filter(
        (c) =>
          c.status === "Active" ||
          c.status === "VIP" ||
          c.status === "Customer",
      ).length,
      prospects: contacts.filter((c) => c.status === "Prospect").length,
      linkedLeads: contacts.filter((c) => c.lead && c.lead !== "-").length,
    };
  }, [contacts]);

  // TanStack Table Setup
  const columnHelper = createColumnHelper<Contact>();
  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: ({ table }) => (
          <input
            type="checkbox"
            className="checkbox checkbox-sm checkbox-primary"
            checked={table.getIsAllRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            className="checkbox checkbox-sm checkbox-primary"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            onClick={(e) => e.stopPropagation()}
          />
        ),
      }),
      columnHelper.accessor("name", {
        header: "Contact Name",
        cell: (info) => (
          <div className="flex items-center gap-3">
            <div className="avatar placeholder">
              <div className="bg-primary text-primary-content rounded-full w-10 h-10 flex items-center justify-center font-bold shadow-sm">
                <span>{info.getValue().charAt(0)}</span>
              </div>
            </div>
            <div>
              <div className="font-bold text-base-content hover:text-primary cursor-pointer hover:underline transition-colors">
                {info.getValue()}
              </div>
              <div className="text-xs text-base-content/60">
                {info.row.original.designation}
              </div>
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("email", {
        header: "Contact Details",
        cell: (info) => (
          <div className="flex flex-col gap-0.5">
            <a
              href={`mailto:${info.getValue()}`}
              className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
            >
              <MdEmail size={14} /> {info.getValue()}
            </a>
            <span className="text-xs text-base-content/70 flex items-center gap-1">
              <MdPhone size={14} /> {info.row.original.phoneNumber}
            </span>
          </div>
        ),
      }),
      columnHelper.accessor("company", {
        header: "Company / Account",
        cell: (info) => (
          <span className="font-semibold text-base-content/90">
            {info.getValue()}
          </span>
        ),
      }),
      // columnHelper.accessor("leadSource", {
      //   header: "Linked Lead",
      //   cell: (info) => <span className="text-sm truncate max-w-[150px] inline-block">{info.getValue()}</span>,
      // }),
      columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => {
          const val = info.getValue();
          const colors: Record<string, string> = {
            Active: "badge-success text-white",
            Customer: "badge-primary text-white",
            VIP: "badge-warning text-warning-content font-bold",
            Prospect: "badge-info text-info-content",
            Inactive: "badge-ghost",
            Blocked: "badge-error text-white",
          };
          return (
            <span
              className={`badge badge-sm border-none shadow-sm ${colors[val]}`}
            >
              {val}
            </span>
          );
        },
      }),
      ...(!isEmployee
  ? [
      columnHelper.accessor("assignedRep", {
        header: "Assigned Rep",
        cell: (info) => (
          <span className="text-sm font-medium">
            {info.getValue()}
          </span>
        ),
      }),
    ]
  : []),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div
            className="dropdown dropdown-end"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={(e) => e.stopPropagation()}
              tabIndex={0}
              className="btn btn-ghost btn-xs btn-square"
            >
              <MdMoreVert size={18} />
            </button>
            <ul
              tabIndex={0}
              className="dropdown-content z-50 menu p-2 shadow-lg bg-base-100 rounded-box w-48 border border-base-200"
            >
              {/* <li>
                <a
                  onClick={() => navigate(`/sales/contacts/${row.original.id}`)}
                >
                  <MdPerson size={16} /> View Profile
                </a>
              </li> */}
              <li>
                <a
                  onClick={() => {
                    // const raw = rawContacts.find(
                    //   (c) => c._id === row.original.id,
                    // );
                    const raw = rawContacts.find(
  (c) => String(c._id) === String(row.original.id)
);

console.log("Matched Contact:", raw);


                    setSelectedContact(raw);
                    setDrawerMode("edit");
                    setDrawerOpen(true);
                  }}
                >
                  <MdEdit size={16} /> Edit Contact
                </a>
              </li>
             {!isEmployee && (
  <li>
    <a>
      <MdAssignmentInd size={16} /> Assign Rep
    </a>
  </li>
)}
              {/* <li>
                <a>
                  <MdEmail size={16} /> Send Email
                </a>
              </li> */}
              <div className="divider my-1"></div>
              <li>
                <a
                  className="text-error hover:bg-error/10"
                  onClick={() => handleDelete(row.original.id)}
                >
                  <MdDelete size={16} /> Delete
                </a>
              </li>
            </ul>
          </div>
        ),
      }),
    ],
    [navigate, rawContacts,isEmployee],
  );

  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.company.toLowerCase().includes(search.toLowerCase()) ||
        c.email.toLowerCase().includes(search.toLowerCase()) ||
        c.assignedRep.toLowerCase().includes(search.toLowerCase());

      const matchesStatus = statusFilter === "All" || c.status === statusFilter;

      const matchesSource =
        sourceFilter === "All" || c.leadSource === sourceFilter;

      const matchesOwner =
        ownerFilter === "All" || c.assignedRep === ownerFilter;

      return matchesSearch && matchesStatus && matchesSource && matchesOwner;
    });
  }, [contacts, search, statusFilter, sourceFilter, ownerFilter]);
  console.log("Filtered Contacts:", filteredContacts);
  const table = useReactTable({
    data: filteredContacts,
    columns,
    state: { rowSelection, sorting },
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <div className="min-h-screen bg-base-200 p-4 md:p-6 font-sans flex flex-col h-full overflow-hidden relative">
      {/* ── Header ── */}
      <PageHeader
      title={isEmployee ? "My Contacts" : "Contacts Management"}
        breadcrumbs={[
          { label: "Dashboard" },
          { label: "Sales" },
          { label: "Contacts", active: true },
        ]}
        showExport
        onExport={() => toast.info("Exporting contacts...")}
        showRefresh
        onRefresh={fetchContacts}
        actions={[
          {
            label: "Add Contact",
            icon: <MdAdd size={16} />,
            variant: "primary",
            onClick: () => navigate("/sales/contacts/new"),
          },
        ]}
      />
      {isRefreshing && (
  <div className="flex items-center gap-2 text-sm text-base-content/60 mb-3">
    <span className="loading loading-spinner loading-xs"></span>
    Refreshing data...
  </div>
)}

      {/* ── Dashboard Stats ── */}
      <StatsGrid
        columns={{ default: 2, md: 4 }}
        stats={[
          {
            label: "Total Contacts",
            value: stats.total,
            color: "text-base-content",
          },
          { label: "Active & VIP", value: stats.active, color: "text-primary" },
          {
            label: "New Prospects",
            value: stats.prospects,
            color: "text-info",
          },
          {
            label: "Linked Leads",
            value: stats.linkedLeads,
            color: "text-success",
          },
        ]}
      />

      {/* ── Toolbar ── */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-4 bg-base-100 p-3 rounded-xl border border-base-300 shadow-sm">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-80">
            <MdSearch
              className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/50"
              size={18}
            />
            <input
              type="text"
              placeholder="Search contacts, emails, companies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input input-sm input-bordered w-full pl-9 focus:outline-none focus:border-primary"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn btn-sm ${showFilters ? "btn-primary" : "btn-outline bg-base-100"} gap-2`}
          >
            <MdFilterList size={16} /> Filters
          </button>
        </div>
      </div>

      {/* ── Filters Panel ── */}
      {showFilters && (
        <div className="bg-base-100 border border-base-300 rounded-xl p-5 mb-4 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 shadow-sm animate-fade-in-down">
          <div>
            <label className="text-xs font-bold text-base-content/70 mb-1 block uppercase">
              Status
            </label>
            {/* <select className="select select-sm select-bordered w-full">
              <option>All</option>
              <option>Active</option>
              <option>VIP</option>
              <option>Prospect</option>
            </select> */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select select-sm select-bordered w-full"
            >
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Prospect">Prospect</option>
              <option value="Customer">Customer</option>
              <option value="VIP">VIP</option>
              <option value="Blocked">Blocked</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-base-content/70 mb-1 block uppercase">
              Contact Source
            </label>
            <select
              className="select select-sm select-bordered w-full"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Website">Website</option>
              <option value="Referral">Referral</option>
              <option value="Cold Call">Cold Call</option>
              <option value="Trade Show">Trade Show</option>
            </select>
          </div>
          {/* <div>
            <label className="text-xs font-bold text-base-content/70 mb-1 block uppercase">
              Assigned Rep
            </label>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="select select-sm select-bordered w-full"
            >
              <option value="All">All</option>
              {salesReps.map((rep: any) => (
                <option key={String(rep._id)} value={rep.memberId?.name}>
                  {rep.memberId?.name}
                </option>
              ))}
            </select>
          </div> */}
          {!isEmployee && (
  <div>
    <label className="text-xs font-bold text-base-content/70 mb-1 block uppercase">
      Assigned Rep
    </label>

    <select
      value={ownerFilter}
      onChange={(e) => setOwnerFilter(e.target.value)}
      className="select select-sm select-bordered w-full"
    >
      <option value="All">All</option>

      {salesReps.map((rep: any) => {
        const member = rep.memberId || rep;

        return (
          <option key={member._id} value={member.name}>
            {member.name}
          </option>
        );
      })}
    </select>
  </div>
)}
          <div className="flex items-end gap-2">
            <button
              className="btn btn-sm btn-ghost flex-1"
              onClick={() => {
                setStatusFilter("All");
                setSourceFilter("All");
                setOwnerFilter("All");
              }}
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* ── Bulk Actions ── */}
      {Object.keys(rowSelection).length > 0 && (
        <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 mb-4 flex items-center justify-between shadow-sm animate-fade-in-up">
          <span className="text-sm font-semibold text-primary">
            {Object.keys(rowSelection).length} contacts selected
          </span>
          <div className="flex gap-2">
            {/* <button className="btn btn-xs btn-primary">Assign Owner</button>
            <button className="btn btn-xs btn-outline bg-base-100">
              Update Status
            </button>
            <button className="btn btn-xs btn-outline bg-base-100">
              Send Email
            </button> */}
            <button
              onClick={() => setBulkDeleteModalOpen(true)}
              className="btn btn-xs btn-error text-white"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* ── Main Content Area ── */}
      <div className="flex-1 bg-base-100 border border-base-300 rounded-xl overflow-hidden shadow-sm flex flex-col relative">
        <div className="flex-1 overflow-auto">
          <table className="table table-pin-rows w-full text-sm">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="bg-base-100 text-base-content/70"
                >
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="font-semibold py-3 cursor-pointer select-none"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                      {{ asc: " 🔼", desc: " 🔽" }[
                        header.column.getIsSorted() as string
                      ] ?? null}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-base-200/50 transition-colors cursor-pointer border-b border-base-200"
                  onClick={() => handleRowClick(row)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="py-3">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              {table.getRowModel().rows.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <MdPerson size={48} className="text-base-content/20" />
                      <p className="text-base-content/50 font-medium">
                        No contacts found matching your criteria.
                      </p>
                      <button
                        onClick={() => navigate("/sales/contacts/new")}
                        className="btn btn-outline btn-sm mt-2"
                      >
                        Create New Contact
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Footer */}
        <div className="border-t border-base-300 p-3 bg-base-100 flex items-center justify-between text-sm">
          <span className="text-base-content/60 font-medium">
            Showing {table.getRowModel().rows.length} of{" "}
            {filteredContacts.length} contacts
          </span>
          <div className="flex items-center gap-3">
            <select
              className="select select-sm select-bordered bg-base-200"
              value={table.getState().pagination.pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
            >
              {[10, 25, 50].map((pageSize) => (
                <option key={pageSize} value={pageSize}>
                  Show {pageSize}
                </option>
              ))}
            </select>
            <div className="join">
              <button
                className="join-item btn btn-sm bg-base-200"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                «
              </button>
              <button className="join-item btn btn-sm bg-base-200">
                Page {table.getState().pagination.pageIndex + 1}
              </button>
              <button
                className="join-item btn btn-sm bg-base-200"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                »
              </button>
            </div>
          </div>
        </div>
      </div>
      <EntityDrawer
        open={drawerOpen}
        mode={drawerMode}
        type={drawerType}
        data={selectedContact}
        onClose={() => setDrawerOpen(false)}
        onSave={(updated: any) => {
          setRawContacts((prev) =>
  prev.map((c) =>
    String(c._id) === String(updated._id)
      ? updated
      : c
  )
);
          setContacts((prev) =>
            prev.map((c) =>
              c.id === updated._id
                ? {
                    ...c,
                    name: updated.firstName + " " + updated.lastName,
                    email: updated.email,
                    phoneNumber: updated.phone?.number,
                    company: updated.company,
                    designation: updated.designation ?? "",
                    leadSource: updated.leadSource ?? "-",
                    city: updated.address?.city ?? "",
                    status: updated.status ?? "Active",
                   assignedRep:
  updated.assignedRep?.name ||
  salesReps.find((rep: any) => {
    const repId = rep.memberId?._id || rep.memberId || rep._id;

    const assignedId =
      updated.assignedRep?._id || updated.assignedRep;

    return String(repId) === String(assignedId);
  })?.fullName ||
  salesReps.find((rep: any) => {
    const repId = rep.memberId?._id || rep.memberId || rep._id;

    const assignedId =
      updated.assignedRep?._id || updated.assignedRep;

    return String(repId) === String(assignedId);
  })?.memberId?.name ||
  "",
                  }
                : c,
            ),
          );

          setDrawerOpen(false);
        }}
      />
    
    <dialog className={`modal ${bulkDeleteModalOpen ? "modal-open" : ""}`}>
  <div className="modal-box">
    <h3 className="font-bold text-lg text-error">
      Confirm Bulk Delete
    </h3>

    <p className="py-4 text-base-content/80">
      Are you sure you want to delete{" "}
      <strong>
        {table.getSelectedRowModel().rows.length} selected contacts
      </strong>
      ? This action cannot be undone.
    </p>

    <div className="modal-action">
      <button
        className="btn btn-ghost"
        onClick={() => setBulkDeleteModalOpen(false)}
      >
        Cancel
      </button>

      <button
        className="btn btn-error text-white"
        onClick={handleBulkDelete}
      >
        Delete
      </button>
    </div>
  </div>
</dialog>
    </div>
    
  );
}
