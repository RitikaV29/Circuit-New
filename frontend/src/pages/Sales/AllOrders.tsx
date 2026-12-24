import React, { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
  MdFilterList,
  MdAdd,
  MdMoreVert,
  MdViewList,
  MdViewModule,
  MdClose,
  MdEdit,
  MdDelete,
  MdWarning,
  MdCheckCircle,
  MdViewKanban,
  MdPrint,
} from "react-icons/md";
import { toast } from "react-toastify";
import { useAuth } from "@/auth/useAuth";
import {
  getOrders,
  updateOrder,
  deleteOrder,
  emailCustomerOrder,
  createOrder,
  type Order,
} from "@/services/orderServices";
import { getSalesReps } from "@/services/salesRepServices";
import ImportExportActions from "@/components/import-export/ImportExportActions";
import type { ColumnConfig } from "@/type/importExport.types";
import { PageHeader, StatsGrid } from "@/components/common";
import { getAllAccounts } from "@/services/api/crm.api";
import { getAllProducts } from "@/services/api/products.api";

const orderColumns: ColumnConfig[] = [
  { key: "orderNumber", label: "Order Number", required: true, type: "string" },
  {
    key: "customerName",
    label: "Customer Name",
    required: true,
    type: "string",
  },
  { key: "productName", label: "Product Name", required: true, type: "string" },
  { key: "quantity", label: "Quantity", required: true, type: "number" },
  { key: "unitPrice", label: "Unit Price", type: "number" },
  { key: "salesRep", label: "Sales Rep", type: "string" },
  { key: "orderDate", label: "Order Date", type: "date" },
  { key: "paymentStatus", label: "Payment Status", type: "string" },
  { key: "orderStatus", label: "Order Status", type: "string" },
  { key: "priority", label: "Priority", type: "string" },
  { key: "product", label: "Product", type: "string" },
  { key: "sku", label: "SKU", type: "string" },
  { key: "sellingPrice", label: "Selling Price", type: "number" },
  { key: "quantity", label: "Qty", type: "number" },
  { key: "discountPct", label: "Discount %", type: "number" },
  { key: "taxPct", label: "Tax %", type: "number" },
  { key: "price", label: "Price", type: "number" },
  { key: "lineTotal", label: "Line Total", type: "number" },
];
export default function AllOrders() {
  const navigate = useNavigate();
  const { auth } = useAuth();
  const queryClient = useQueryClient();

  // State
  const [view, setView] = useState<"table" | "card" | "kanban">("table");
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [rowSelection, setRowSelection] = useState({});
  const [sorting, setSorting] = useState<SortingState>([]);

  // Modal States
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<string | null>(null);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [bulkStatusModalOpen, setBulkStatusModalOpen] = useState(false);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<Order["orderStatus"]>("Pending");
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [orderToEdit, setOrderToEdit] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [deliveryFilter, setDeliveryFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  // Data Fetching
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["orders", auth.slug],
    queryFn: () => getOrders(auth.slug || "default-tenant"),
  });

  const { data: repsData } = useQuery({
    queryKey: ["salesReps", auth.slug],
    queryFn: () => getSalesReps(auth.slug || "default-tenant"),
    enabled: editModalOpen,
  });

  const salesReps = useMemo(() => {
    return (
      repsData?.data
        ?.map((r: any) => r.memberId?.name || r.name || r.fullName)
        .filter(Boolean) || []
    );
  }, [repsData]);

  const { data: accountsData } = useQuery({
    queryKey: ["accounts", auth.slug],
    queryFn: () => getAllAccounts(auth.slug || "default-tenant"),
    enabled: editModalOpen,
  });

  const { data: products } = useQuery({
    queryKey: ["products", auth.slug],
    queryFn: () => getAllProducts(auth.slug || "default-tenant"),
    enabled: editModalOpen,
  });
  const customers = useMemo(() => {
    return (
      accountsData?.data?.data?.map((acc: any) => ({
        id: acc._id,
        name: acc.accountName,
        contact:
          `${acc.primaryContact?.firstName || ""} ${acc.primaryContact?.lastName || ""}`.trim(),
        phone:
          `${acc.primaryContact?.phone?.countryCode || ""} ${acc.primaryContact?.phone?.number || ""}`.trim(),
        email: acc.primaryContact?.email || "",
        billing: `${acc.billingAddress?.addressLine1 || ""}, ${acc.billingAddress?.city || ""}`,
        shipping: `${acc.shippingAddress?.addressLine1 || ""}, ${acc.shippingAddress?.city || ""}`,
      })) || []
    );
  }, [accountsData]);

  const productsData = useMemo(() => {
    return (
      products?.data?.map((p: any) => ({
        id: p._id || p.id,
        name: p.productName || p.name,
        productCode: p.productCode || p.sku || "PROD",
        productType: p.productType || "Other",
        sku: p.sku || "",
        stock: p.stockQuantity ?? p.openingStock ?? 0,
        retail: p.sellingPrice || p.unitPrice || 0,
        cost: p.costPrice || 0,
      })) || []
    );
  }, [products]);

  const handleEditProductChange = (index: number, productId: string) => {
    const product = productsData.find((p: any) => p.id === productId);

    setOrderToEdit((prev: any) => {
      if (!prev) return prev;

      const items = [...(prev.items || [])];

      items[index] = {
        ...items[index],
        productId,
        productName: product?.name || "",
        sku: product?.sku || "",
        stock: product?.stock || 0,
        retailPrice: product?.retail || 0,
        costPrice: product?.cost || 0,
        sellingPrice: product?.retail || 0,
        quantity: 1,
        discountPct: 0,
        taxPct: 0,
      };

      return { ...prev, items };
    });
  };

  const handleEditItemChange = (index: number, field: string, value: any) => {
    setOrderToEdit((prev: any) => {
      if (!prev) return prev;

      const items = [...(prev.items || [])];
      items[index] = { ...items[index], [field]: value };

      return { ...prev, items };
    });
  };

  const addEditItem = () => {
    setOrderToEdit((prev: any) => {
      if (!prev) return prev;

      return {
        ...prev,
        items: [
          ...(prev.items || []),
          {
            productId: "",
            productName: "",
            sku: "",
            stock: 0,
            retailPrice: 0,
            costPrice: 0,
            sellingPrice: 0,
            quantity: 1,
            discountPct: 0,
            taxPct: 0,
          },
        ],
      };
    });
  };

  const removeEditItem = (index: number) => {
    setOrderToEdit((prev: any) => {
      if (!prev || (prev.items || []).length <= 1) return prev;

      return {
        ...prev,
        items: prev.items.filter((_: any, i: number) => i !== index),
      };
    });
  };
  const editSubtotal = useMemo(() => {
    return (orderToEdit?.items || []).reduce((sum: number, item: any) => {
      const price = Number(item.sellingPrice) || 0;
      const quantity = Number(item.quantity) || 0;
      const discount = Number(item.discountPct) || 0;
      const tax = Number(item.taxPct) || 0;

      const afterDiscount = price * quantity * (1 - discount / 100);
      const total = afterDiscount * (1 + tax / 100);

      return sum + total;
    }, 0);
  }, [orderToEdit?.items]);

  const editGrandTotal = useMemo(() => {
    if (!orderToEdit) return 0;

    return (
      editSubtotal -
      (Number(orderToEdit.summaryDiscount) || 0) +
      (Number(orderToEdit.summaryTax) || 0) +
      (Number(orderToEdit.shippingCharges) || 0) +
      (Number(orderToEdit.adjustment) || 0)
    );
  }, [editSubtotal, orderToEdit]);

  const editOutstanding =
    editGrandTotal - (Number(orderToEdit?.advancePayment) || 0);

  const handleEditCustomerChange = (customerId: string) => {
    const customer = customers.find((c: any) => c.id === customerId);

    setOrderToEdit((prev: any) => {
      if (!prev) return prev;

      return {
        ...prev,
        customerId,
        customerName: customer?.name || "",
        contactPerson: customer?.contact || "",
        phone: customer?.phone || "",
        email: customer?.email || "",
        billingAddress: customer?.billing || "",
        shippingAddress: prev.sameAsBilling
          ? customer?.billing || ""
          : customer?.shipping || "",
      };
    });
  };

  const handleEditBillingChange = (value: string) => {
    setOrderToEdit((prev: any) => {
      if (!prev) return prev;

      return {
        ...prev,
        billingAddress: value,
        shippingAddress: prev.sameAsBilling ? value : prev.shippingAddress,
      };
    });
  };

  const handleEditSameAsBilling = (checked: boolean) => {
    setOrderToEdit((prev: any) => {
      if (!prev) return prev;

      return {
        ...prev,
        sameAsBilling: checked,
        shippingAddress: checked
          ? prev.billingAddress || ""
          : prev.shippingAddress || "",
      };
    });
  };
  const orders = data?.data || [];
  console.log(orders);
  // Mutations
  const updateMutation = useMutation({
    mutationFn: (vars: { id: string; payload: Partial<Order> }) =>
      updateOrder(vars.id, vars.payload, auth.slug || "default-tenant"),
    // onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orders"] }),
    onSuccess: async (response) => {
      console.log("UPDATE API RESPONSE:", response);

      await queryClient.invalidateQueries({
        queryKey: ["orders", auth.slug],
        exact: true,
      });

      await refetch();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteOrder(id, auth.slug || "default-tenant"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orders"] }),
  });

  const emailMutation = useMutation({
    mutationFn: (id: string) =>
      emailCustomerOrder(id, auth.slug || "default-tenant"),
    onSuccess: (data) => {
      setSuccessMessage(data.message || "Email sent to customer successfully!");
      setSuccessModalOpen(true);
    },
    onError: () => toast.error("Failed to send email."),
  });

  // Action Helpers
  const getSelectedOrders = () => {
    const selectedIndices = Object.keys(rowSelection).map(Number);
    return selectedIndices.map((index) => filteredOrders[index]);
  };

  // Actions
  const initiateDelete = useCallback((id: string) => {
    setOrderToDelete(id);
    setDeleteModalOpen(true);
  }, []);

  const confirmDelete = async () => {
    if (!orderToDelete) return;
    try {
      await deleteMutation.mutateAsync(orderToDelete);
      setDeleteModalOpen(false);
      setOrderToDelete(null);
      if (selectedOrder?.id === orderToDelete) setSelectedOrder(null);
      setSuccessMessage("Order deleted successfully!");
      setSuccessModalOpen(true);
      toast.success("Order deleted successfully!");
    } catch (error: unknown) {
      toast.error("Failed to delete order.");
      console.error("Error deleting order:", error);
    }
  };

  // const handleImportSubmit = async (validRows: any[]) => {
  //   await Promise.all(validRows.map(row => createOrder(auth.slug || "default-tenant", row as Partial<Order>)));
  //   queryClient.invalidateQueries({ queryKey: ["orders"] });
  // };
  const handleImportSubmit = async (validRows: any[]) => {
    const targetSlug = auth.slug?.trim();
    if (!targetSlug) {
      throw new Error("Organization slug is missing. Please sign in again.");
    }

    const results = await Promise.allSettled(
      validRows.map((row) => {
        const hasProduct = Boolean(
          String(row.product || "").trim() || String(row.sku || "").trim()
        );
        const unitPrice = Number(row.sellingPrice ?? row.price ?? row.orderValue ?? 0);
        const quantity = Number(row.quantity ?? 1) || 1;
        const discountPct = Number(row.discountPct ?? 0);
        const taxPct = Number(row.taxPct ?? 0);

        const rawStatus = String(row.orderStatus || "").trim();
        const normalizedStatus =
          rawStatus.toLowerCase() === "confirmed" ? "Approved" : rawStatus || undefined;

        const rawPaymentStatus = String(row.paymentStatus || "").trim();
        const lowerPayStatus = rawPaymentStatus.toLowerCase();
        const normalizedPaymentStatus =
          lowerPayStatus === "failed" || lowerPayStatus === "pending"
            ? "Unpaid"
            : rawPaymentStatus || undefined;

        const payload: Record<string, unknown> = {
          orderNumber: row.orderNumber,
          customerName: row.customerName,
          salesOwner: row.salesRep || undefined,
          orderDate: row.orderDate || undefined,
          grandTotal: row.orderValue !== undefined && row.orderValue !== "" ? Number(row.orderValue) : undefined,
          paymentStatus: normalizedPaymentStatus,
          status: normalizedStatus,
          priority: row.priority || undefined,
          items: hasProduct
            ? [
                {
                  productName: row.product || undefined,
                  productCode: row.sku || undefined,
                  sku: row.sku || undefined,
                  unitPrice,
                  quantity,
                  discountPct,
                  taxPct,
                  lineTotal: row.lineTotal !== undefined && row.lineTotal !== "" ? Number(row.lineTotal) : undefined,
                },
              ]
            : [],
        };

        return createOrder(targetSlug, payload as Partial<Order>);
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
        errors.push(`Row ${idx + 2} (${validRows[idx]?.orderNumber || "?"}): ${msg}`);
      }
    });

    if (succeeded > 0) {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
    }

    return {
      succeeded,
      failed: errors.length,
      errors,
    };
  };

  // const handleStatusChange = async (orderId: string, newStatus: Order["orderStatus"]) => {
  //   try {
  //     console.log("Import rows:", validRows);

  //     await Promise.all(
  //       validRows.map((row) =>
  //         createOrder(auth.slug || "default-tenant", row as Partial<Order>),
  //       ),
  //     );

  //     await queryClient.invalidateQueries({
  //       queryKey: ["orders", auth.slug],
  //     });
  //   } catch (error: any) {
  //     console.error("Import API Error:", error);
  //     console.log("Backend response:", error.response?.data);
  //     console.log("Status:", error.response?.status);
  //     throw error;
  //   }
  // };
  const handleStatusChange = async (
    orderId: string,
    newStatus: Order["orderStatus"],
  ) => {
    try {
      await updateMutation.mutateAsync({
        id: orderId,
        payload: { orderStatus: newStatus },
      });
      toast.success(`Order marked as ${newStatus}`);
    } catch (e: unknown) {
      toast.error("Failed to update status");
      console.error("Error updating order status:", e);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderToEdit) return;
    const editPayload = {
      ...orderToEdit,

      // salesRep: orderToEdit.salesOwner || orderToEdit.salesRep,
      salesRep: orderToEdit.salesRep,
      salesOwner: orderToEdit.salesRep,
      orderStatus: orderToEdit.status || orderToEdit.orderStatus,
      orderValue: orderToEdit.grandTotal ?? orderToEdit.orderValue,

      items: orderToEdit.items.map((item) => {
        const price = item.sellingPrice ?? item.retailPrice ?? 0;
        const discount = item.discountPct ?? 0;
        const tax = item.taxPct ?? 0;

        const lineTotal =
          price * item.quantity * (1 - discount / 100) * (1 + tax / 100);

        return {
          ...item,
          productId:
            typeof item.productId === "string"
              ? item.productId
              : item.productId?._id || "",
          sellingPrice: price,
          lineTotal,
        };
      }),

      products: orderToEdit.items.map((item) => {
        const price = item.sellingPrice ?? item.retailPrice ?? 0;
        const discount = item.discountPct ?? 0;
        const tax = item.taxPct ?? 0;

        const productId =
          typeof item.productId === "string"
            ? item.productId
            : item.productId?._id || "";

        const total =
          item.lineTotal ??
          price * item.quantity * (1 - discount / 100) * (1 + tax / 100);

        return {
          productId,
          productName: item.productName || "",
          sku: item.sku || "",
          price,
          quantity: item.quantity,
          discount,
          tax,
          total,
        };
      }),

      notes: {
        internal:
          orderToEdit.internalNotes || orderToEdit.notes?.internal || "",
        customer:
          orderToEdit.customerNotes || orderToEdit.notes?.customer || "",
      },
    };
    try {
      // await updateMutation.mutateAsync({ id: orderToEdit.id, payload: orderToEdit });
      console.log("EDIT PAYLOAD:", editPayload);
      await updateMutation.mutateAsync({
        id: orderToEdit.id,
        payload: editPayload,
      });
      setEditModalOpen(false);
      // if (selectedOrder?.id === orderToEdit.id) {
      //    setSelectedOrder(orderToEdit);
      // }
      if (selectedOrder?.id === orderToEdit.id) {
        setSelectedOrder((prev) =>
          prev
            ? {
                ...prev,
                ...editPayload,
              }
            : prev,
        );
      }
      setSuccessMessage("Order updated successfully!");
      setSuccessModalOpen(true);
    } catch (error: any) {
      console.error("Update order failed:", error);
      console.log("API response:", error.response?.data);
      console.log("Status:", error.response?.status);

      toast.error(error.response?.data?.message || "Failed to update order.");
    }
  };

  const handleBulkStatusUpdate = async () => {
    const selected = getSelectedOrders();
    try {
      await Promise.all(
        selected.map((o) =>
          updateMutation.mutateAsync({
            id: o.id,
            payload: { orderStatus: newStatus },
          }),
        ),
      );
      setBulkStatusModalOpen(false);
      setRowSelection({});
      setSuccessMessage(`Status updated to ${newStatus} for selected orders!`);
      setSuccessModalOpen(true);
    } catch (error: unknown) {
      console.error("Error updating order status:", error);
      toast.error("Failed to update status for some orders.");
    }
  };

  const handleBulkDelete = async () => {
    const selected = getSelectedOrders();
    try {
      await Promise.all(selected.map((o) => deleteMutation.mutateAsync(o.id)));
      setBulkDeleteModalOpen(false);
      setRowSelection({});
      if (selectedOrder && selected.find((so) => so.id === selectedOrder.id)) {
        setSelectedOrder(null);
      }
      setSuccessMessage(`${selected.length} orders deleted successfully!`);
      setSuccessModalOpen(true);
    } catch (error: unknown) {
      console.error("Error deleting orders:", error);
      toast.error("Failed to delete some orders.");
    }
  };

  const triggerSuccess = (message: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSuccessMessage(message);
    setSuccessModalOpen(true);
  };

  const handleSendEmail = (e: React.MouseEvent, id: string) => {
    if (e) e.stopPropagation();
    toast.info("Sending email...");
    emailMutation.mutate(id);
  };

  // Kanban Drag & Drop
  const handleDragStart = (e: React.DragEvent, orderId: string) => {
    e.dataTransfer.setData("orderId", orderId);
  };

  const handleDrop = (e: React.DragEvent, newStatus: Order["orderStatus"]) => {
    const orderId = e.dataTransfer.getData("orderId");
    if (orderId) {
      handleStatusChange(orderId, newStatus);
    }
  };

  // Filtering
  // const filteredOrders = useMemo(() => {
  //   return orders.filter(o =>
  //     o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
  //     o.customerName.toLowerCase().includes(search.toLowerCase()) ||
  //     o.salesRep.toLowerCase().includes(search.toLowerCase())
  //   );
  // }, [orders, search]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o: any) => {
      const searchMatch =
        (o.orderNumber || "").toLowerCase().includes(search.toLowerCase()) ||
        (o.customerName || "").toLowerCase().includes(search.toLowerCase()) ||
        (o.salesRep || o.salesOwner || "")
          .toLowerCase()
          .includes(search.toLowerCase());

      const statusMatch =
        statusFilter === "All" ||
        o.orderStatus === statusFilter ||
        o.status === statusFilter;

      const paymentMatch =
        paymentFilter === "All" || o.paymentStatus === paymentFilter;

      const deliveryMatch =
        deliveryFilter === "All" || o.deliveryStatus === deliveryFilter;

      const priorityMatch =
        priorityFilter === "All" || o.priority === priorityFilter;

      return (
        searchMatch &&
        statusMatch &&
        paymentMatch &&
        deliveryMatch &&
        priorityMatch
      );
    });
  }, [
    orders,
    search,
    statusFilter,
    paymentFilter,
    deliveryFilter,
    priorityFilter,
  ]);
  // Stats
  const stats = useMemo(() => {
    return {
      total: orders.length,
      revenue: orders.reduce((sum, o) => sum + o.orderValue, 0),
      draft: orders.filter((o) => o.orderStatus === "Draft").length,
      pending: orders.filter((o) => o.orderStatus === "Pending").length,
      processing: orders.filter((o) => o.orderStatus === "Processing").length,
      delivered: orders.filter((o) => o.orderStatus === "Delivered").length,
      cancelled: orders.filter((o) => o.orderStatus === "Cancelled").length,
      aov:
        orders.length > 0
          ? orders.reduce((sum, o) => sum + o.orderValue, 0) / orders.length
          : 0,
    };
  }, [orders]);

  const overDueCount = orders.filter(
    (o) =>
      new Date(o.deliveryDate) < new Date() && o.deliveryStatus !== "Delivered",
  ).length;

  // Table Definition
  const columnHelper = createColumnHelper<Order>();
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
      columnHelper.accessor("orderNumber", {
        header: "Order #",
        cell: (info) => (
          <span className="font-semibold text-primary hover:underline cursor-pointer">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("customerName", {
        header: "Customer",
        cell: (info) => <span className="font-medium">{info.getValue()}</span>,
      }),
      columnHelper.accessor("salesRep", {
        header: "Sales Rep",
        cell: (info) => (
          <div className="flex items-center gap-2">
            <img
              src={
                info.row.original.salesRepAvatar ||
                `https://ui-avatars.com/api/?name=${info.getValue()}`
              }
              alt="rep"
              className="w-6 h-6 rounded-full"
            />
            <span className="text-xs">{info.getValue()}</span>
          </div>
        ),
      }),
      columnHelper.accessor("orderDate", {
        header: "Order Date",
        cell: (info) =>
          new Date(info.getValue()).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
      }),
      columnHelper.accessor("orderValue", {
        header: "Total",
        cell: (info) => (
          <span className="font-semibold text-success">
            ₹
            {info
              .getValue()
              ?.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        ),
      }),
      columnHelper.accessor("paymentStatus", {
        header: "Payment",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span
              className={`badge badge-sm font-semibold border-none ${val === "Paid" ? "badge-success text-white" : val === "Unpaid" ? "badge-error text-white" : "badge-warning"}`}
            >
              {val}
            </span>
          );
        },
      }),
      columnHelper.accessor("orderStatus", {
        header: "Status",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span
              className={`badge badge-sm badge-outline ${val === "Completed" || val === "Delivered" ? "badge-primary" : val === "Cancelled" ? "badge-error" : "badge-neutral"}`}
            >
              {val}
            </span>
          );
        },
      }),
      columnHelper.accessor("priority", {
        header: "Priority",
        cell: (info) => (
          <span
            className={`badge badge-sm ${info.getValue() === "Urgent" || info.getValue() === "High" ? "badge-error text-white" : "badge-ghost"}`}
          >
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div
            className="dropdown dropdown-end"
            onClick={(e) => e.stopPropagation()}
          >
            <button tabIndex={0} className="btn btn-ghost btn-xs btn-square">
              <MdMoreVert size={16} />
            </button>
            <ul
              tabIndex={0}
              className="dropdown-content z-50 menu p-2 shadow bg-base-100 rounded-box w-44 border border-base-200"
            >
              <li>
                <a
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedOrder(row.original);
                  }}
                >
                  <MdViewList /> View Details
                </a>
              </li>
              <li>
                <a
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log("EDIT ORDER DATA:", row.original);
                    console.log("EDIT ITEMS:", row.original.items);
                    console.log("EDIT PRODUCTS:", row.original.products);
                    // setOrderToEdit(row.original); setEditModalOpen(true);

                    setOrderToEdit({
                      ...row.original,
                      items: (row.original.items || []).map((item: any) => ({
                        ...item,

                        productId:
                          typeof item.productId === "object"
                            ? item.productId._id
                            : item.productId,

                        productName:
                          item.productName || item.productId?.productName || "",

                        sku: item.sku || item.productId?.productCode || "",

                        sellingPrice: item.sellingPrice ?? item.unitPrice ?? 0,

                        retailPrice: item.retailPrice ?? item.unitPrice ?? 0,

                        costPrice: item.costPrice ?? 0,

                        stock: item.stock ?? 0,

                        quantity: item.quantity ?? 1,
                      })),
                    });
                    setEditModalOpen(true);
                  }}
                >
                  <MdEdit /> Edit Order
                </a>
              </li>
              {/* <li><a onClick={(e) => triggerSuccess("Invoice generated successfully!", e)}><MdReceipt /> Generate Invoice</a></li> */}
              {/* <li><a onClick={(e) => triggerSuccess("PDF downloaded successfully!", e)}><MdPictureAsPdf /> Download PDF</a></li> */}
              <div className="divider my-1"></div>
              <li>
                <a
                  className="text-error"
                  onClick={(e) => {
                    e.stopPropagation();
                    initiateDelete(row.original.id);
                  }}
                >
                  <MdDelete /> Delete Order
                </a>
              </li>
            </ul>
          </div>
        ),
      }),
    ],
    [initiateDelete],
  );

  const table = useReactTable({
    data: filteredOrders,
    columns,
    state: { rowSelection, sorting },
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center h-full space-y-4">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p>Loading Orders...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-base-200 p-4 md:p-6 font-sans flex flex-col h-full overflow-hidden relative">
      {/* ── Page Header ── */}
      <PageHeader
        title="All Orders"
        breadcrumbs={[
          { label: "Dashboard" },
          { label: "Sales" },
          { label: "Orders" },
          { label: "All Orders", active: true },
        ]}
        showRefresh
        onRefresh={() => refetch()}
        actions={[
          {
            label: "Create Order",
            icon: <MdAdd size={16} />,
            variant: "primary",
            onClick: () => navigate("/sales/orders/new"),
          },
        ]}
      >
        <ImportExportActions
          moduleName="Orders"
          columns={orderColumns}
          data={filteredOrders}
          selectedData={getSelectedOrders()}
          onImportSubmit={handleImportSubmit}
        />
      </PageHeader>
      {isFetching && !isLoading && (
        <div className="flex items-center gap-2 text-sm text-base-content/60 mb-3">
          <span className="loading loading-spinner loading-xs"></span>
          Refreshing data...
        </div>
      )}

      {/* ── Alerts ── */}
      {overDueCount > 0 && (
        <div className="alert alert-warning shadow-sm mb-4 py-2 text-sm rounded-xl">
          <MdWarning size={20} />
          <span>Warning: You have {overDueCount} overdue deliveries.</span>
          <button className="btn btn-sm btn-ghost">View</button>
        </div>
      )}

      {/* ── Stats Dashboard ── */}
      <StatsGrid
        columns={{ default: 2, sm: 4, md: 4, lg: 8 }}
        stats={[
          {
            label: "Total Orders",
            value: stats.total,
            color: "text-base-content",
          },
          {
            label: "Revenue",
            value: `₹${(stats.revenue / 1000).toFixed(1)}k`,
            color: "text-success",
          },
          { label: "Draft", value: stats.draft, color: "text-base-content/50" },
          { label: "Pending", value: stats.pending, color: "text-warning" },
          { label: "Processing", value: stats.processing, color: "text-info" },
          { label: "Delivered", value: stats.delivered, color: "text-primary" },
          { label: "Cancelled", value: stats.cancelled, color: "text-error" },
          {
            label: "Avg Value",
            value: `₹${stats.aov.toFixed(0)}`,
            color: "text-base-content",
          },
        ]}
      />

      {/* ── Toolbar ── */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-4 bg-base-100 p-3 rounded-xl border border-base-300 shadow-sm">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-72">
            <MdSearch
              className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/50"
              size={18}
            />
            <input
              type="text"
              placeholder="Search by Order #, Customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input input-sm input-bordered w-full pl-9"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn btn-sm ${showFilters ? "btn-primary" : "btn-outline"} gap-2`}
          >
            <MdFilterList size={16} /> Filters
          </button>
        </div>

        <div className="flex bg-base-200 p-1 rounded-lg border border-base-300">
          <button
            onClick={() => setView("table")}
            className={`btn btn-sm btn-ghost px-3 ${view === "table" ? "bg-base-100 shadow-sm" : ""}`}
          >
            <MdViewList size={18} /> Table
          </button>
          <button
            onClick={() => setView("card")}
            className={`btn btn-sm btn-ghost px-3 ${view === "card" ? "bg-base-100 shadow-sm" : ""}`}
          >
            <MdViewModule size={18} /> Card
          </button>
          <button
            onClick={() => setView("kanban")}
            className={`btn btn-sm btn-ghost px-3 ${view === "kanban" ? "bg-base-100 shadow-sm" : ""}`}
          >
            <MdViewKanban size={18} /> Kanban
          </button>
        </div>
      </div>

      {/* ── Filters Panel ── */}
      {showFilters && (
        // <div className="bg-base-100 border border-base-300 rounded-xl p-5 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 shadow-sm">
        //   <div><label className="text-xs font-semibold mb-1 block">Order Status</label><select className="select select-sm select-bordered w-full"><option>All</option><option>Pending</option><option>Processing</option></select></div>
        //   <div><label className="text-xs font-semibold mb-1 block">Payment Status</label><select className="select select-sm select-bordered w-full"><option>All</option><option>Paid</option><option>Unpaid</option></select></div>
        //   <div><label className="text-xs font-semibold mb-1 block">Delivery Status</label><select className="select select-sm select-bordered w-full"><option>All</option><option>Pending</option><option>Shipped</option></select></div>
        //   <div><label className="text-xs font-semibold mb-1 block">Priority</label><select className="select select-sm select-bordered w-full"><option>All</option><option>Urgent</option><option>High</option></select></div>
        //   <div className="col-span-full flex justify-end gap-2 mt-2">
        //     <button className="btn btn-sm btn-ghost">Reset Filters</button>
        //     <button className="btn btn-sm btn-primary">Apply Filters</button>
        //   </div>
        // </div>
        <div className="bg-base-100 border border-base-300 rounded-xl p-5 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 shadow-sm">
          <div>
            <label className="text-xs font-semibold mb-1 block">
              Order Status
            </label>
            <select
              className="select select-sm select-bordered w-full"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold mb-1 block">
              Payment Status
            </label>
            <select
              className="select select-sm select-bordered w-full"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold mb-1 block">
              Delivery Status
            </label>
            <select
              className="select select-sm select-bordered w-full"
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Pending">Pending</option>
              <option value="Shipped">Shipped</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold mb-1 block">Priority</label>
            <select
              className="select select-sm select-bordered w-full"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
            </select>
          </div>

          <div className="col-span-full flex justify-end gap-2 mt-2">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setStatusFilter("All");
                setPaymentFilter("All");
                setDeliveryFilter("All");
                setPriorityFilter("All");
              }}
            >
              Reset Filters
            </button>
          </div>
        </div>
      )}

      {/* ── Bulk Actions ── */}
      {Object.keys(rowSelection).length > 0 && view === "table" && (
        <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 mb-4 flex items-center justify-between shadow-sm animate-fade-in-up">
          <span className="text-sm font-semibold text-primary">
            {Object.keys(rowSelection).length} orders selected
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setBulkStatusModalOpen(true)}
              className="btn btn-xs btn-primary"
            >
              Change Status
            </button>
            {/* <button onClick={() => toast.info("Assign Rep function not fully implemented")} className="btn btn-xs btn-outline bg-base-100">Assign Rep</button> */}
            <button
              onClick={() => setBulkDeleteModalOpen(true)}
              className="btn btn-xs btn-error btn-outline"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* ── Main Content Area ── */}
      <div className="flex-1 bg-base-100 border border-base-300 rounded-xl overflow-hidden shadow-sm flex flex-col relative">
        {/* View 1: Table */}
        {view === "table" && (
          <div className="flex-1 overflow-auto">
            <table className="table table-pin-rows table-pin-cols w-full text-sm">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr
                    key={headerGroup.id}
                    className="bg-base-200/50 text-base-content/70"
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
                    onClick={() => setSelectedOrder(row.original)}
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
                    <td
                      colSpan={columns.length}
                      className="text-center py-12 text-base-content/50"
                    >
                      No orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* View 2: Card Grid */}
        {view === "card" && (
          <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-base-200/30 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className="card bg-base-100 shadow-sm border border-base-300 hover:border-primary cursor-pointer transition-colors p-4"
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="font-bold text-primary">
                    {order.orderNumber}
                  </span>
                  <span
                    className={`badge badge-sm ${order.orderStatus === "Processing" ? "badge-info" : "badge-ghost"}`}
                  >
                    {order.orderStatus}
                  </span>
                </div>
                <p className="text-sm font-semibold mb-1">
                  {order.customerName}
                </p>
                <p className="text-xs text-base-content/60 mb-4">
                  {new Date(order.orderDate).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <div className="flex justify-between items-end border-t border-base-200 pt-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={
                        order.salesRepAvatar ||
                        `https://ui-avatars.com/api/?name=${order.salesRep}`
                      }
                      alt="rep"
                      className="w-6 h-6 rounded-full"
                    />
                    <span className="text-xs font-medium">
                      {order.salesRep}
                    </span>
                  </div>
                  <span className="font-bold text-success">
                    ₹{order.orderValue.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* View 3: Kanban Board */}
        {view === "kanban" && (
          <div className="flex-1 overflow-x-auto p-4 flex gap-4 bg-base-200/50 min-h-[500px]">
            {[
              "Draft",
              "Pending",
              "Processing",
              "Shipped",
              "Delivered",
              "Completed",
            ].map((status) => (
              <div
                key={status}
                className="flex-none w-72 bg-base-100 rounded-xl border border-base-300 flex flex-col max-h-full"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, status as Order["orderStatus"])}
              >
                <div className="p-3 border-b border-base-200 font-bold flex justify-between items-center bg-base-200/30 rounded-t-xl">
                  <span className="text-base-content/80">{status}</span>
                  <span className="badge badge-sm">
                    {orders.filter((o) => o.orderStatus === status).length}
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-3">
                  {orders
                    .filter((o) => o.orderStatus === status)
                    .map((order) => (
                      <div
                        key={order.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, order.id)}
                        onClick={() => setSelectedOrder(order)}
                        className="bg-base-100 p-3 rounded-lg border border-base-300 shadow-sm cursor-grab active:cursor-grabbing hover:border-primary"
                      >
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-bold text-primary">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`badge badge-xs ${order.priority === "Urgent" ? "badge-error" : "badge-ghost"}`}
                          >
                            {order.priority}
                          </span>
                        </div>
                        <p className="text-sm font-semibold truncate">
                          {order.customerName}
                        </p>
                        <div className="mt-3 flex justify-between items-center text-xs text-base-content/60">
                          <span>
                            {new Date(order.orderDate).toLocaleDateString(
                              "en-GB",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              },
                            )}
                          </span>
                          <span className="font-bold text-success">
                            ₹{order.orderValue.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Table Pagination Footer */}
        {view === "table" && (
          <div className="border-t border-base-300 p-3 bg-base-100 flex items-center justify-between text-sm">
            <span className="text-base-content/60">
              Showing {table.getRowModel().rows.length} of{" "}
              {filteredOrders.length} orders
            </span>
            <div className="flex items-center gap-2">
              <select
                className="select select-sm select-bordered"
                value={table.getState().pagination.pageSize}
                onChange={(e) => table.setPageSize(Number(e.target.value))}
              >
                {[10, 25, 50, 100].map((pageSize) => (
                  <option key={pageSize} value={pageSize}>
                    Show {pageSize}
                  </option>
                ))}
              </select>
              <div className="join">
                <button
                  className="join-item btn btn-sm"
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                >
                  «
                </button>
                <button className="join-item btn btn-sm">
                  Page {table.getState().pagination.pageIndex + 1}
                </button>
                <button
                  className="join-item btn btn-sm"
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                >
                  »
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Order Details Drawer ── */}
      <div
        className={`fixed inset-0 bg-black/40 z-[100] transition-opacity ${selectedOrder ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={() => setSelectedOrder(null)}
      >
        <div
          className={`absolute right-0 top-0 h-full w-full md:w-[700px] bg-base-100 shadow-2xl transition-transform duration-300 transform ${selectedOrder ? "translate-x-0" : "translate-x-full"} flex flex-col`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drawer Header */}
          <div className="p-5 border-b border-base-300 flex justify-between items-center bg-base-200/50">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="font-mono text-lg font-bold text-primary">
                  {selectedOrder?.orderNumber}
                </span>
                <span
                  className={`badge badge-sm ${selectedOrder?.orderStatus === "Completed" ? "badge-primary" : "badge-ghost"}`}
                >
                  {selectedOrder?.orderStatus}
                </span>
              </div>
              <p className="text-sm text-base-content/60">
                {" "}
                Placed on{" "}
                {selectedOrder &&
                  new Date(selectedOrder.orderDate).toLocaleDateString("en-GB")}
              </p>
            </div>
            <div className="flex gap-2">
              {/* <button className="btn btn-ghost btn-sm btn-square"><MdPrint size={18} /></button> */}
              <button
                onClick={() => setSelectedOrder(null)}
                className="btn btn-ghost btn-circle btn-sm"
              >
                <MdClose size={20} />
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-base-100">
            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2 pb-6 border-b border-base-200">
              {selectedOrder?.orderStatus === "Pending" && (
                <button
                  onClick={() =>
                    handleStatusChange(selectedOrder.id, "Approved")
                  }
                  className="btn btn-sm btn-success text-white"
                >
                  Approve Order
                </button>
              )}
              {selectedOrder?.orderStatus === "Approved" && (
                <button
                  onClick={() =>
                    handleStatusChange(selectedOrder.id, "Processing")
                  }
                  className="btn btn-sm btn-info text-white"
                >
                  Mark Processing
                </button>
              )}
              {/* <button onClick={(e) => triggerSuccess("Invoice generated successfully!", e)} className="btn btn-sm btn-outline"><MdReceipt /> Generate Invoice</button> */}
              {/* <button onClick={(e) => { if (selectedOrder) handleSendEmail(e, selectedOrder.id); }} className="btn btn-sm btn-outline"><MdEmail /> Email Customer</button> */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (selectedOrder) {
                    setOrderToEdit(selectedOrder);
                    setEditModalOpen(true);
                  }
                }}
                className="btn btn-sm btn-outline"
              >
                <MdEdit /> Edit Order
              </button>
              <button
                className="btn btn-sm btn-outline btn-error ml-auto"
                onClick={(e) => {
                  e.stopPropagation();
                  if (selectedOrder) initiateDelete(selectedOrder.id);
                }}
              >
                <MdDelete /> Delete Order
              </button>
            </div>

            {/* 2-Col Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm">
              <section>
                <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-3 text-xs">
                  Customer Details
                </h3>
                <div className="space-y-2">
                  <p>
                    <span className="font-semibold block">
                      {selectedOrder?.customerName}
                    </span>
                  </p>
                  <p className="text-base-content/70">
                    {selectedOrder?.contactPerson}
                  </p>
                  <p className="text-base-content/70">{selectedOrder?.email}</p>
                  <p className="text-base-content/70">{selectedOrder?.phone}</p>
                </div>
              </section>
              <section>
                <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-3 text-xs">
                  Delivery & Rep
                </h3>
                <div className="space-y-2">
                  <p>
                    <span className="text-base-content/50">Est. Delivery:</span>{" "}
                    <span className="font-medium">
                      {" "}
                      {selectedOrder?.deliveryDate
                        ? new Date(
                            selectedOrder.deliveryDate,
                          ).toLocaleDateString("en-GB")
                        : "N/A"}
                    </span>
                  </p>
                  <p>
                    <span className="text-base-content/50">
                      Delivery Status:
                    </span>{" "}
                    <span className="font-medium">
                      {selectedOrder?.deliveryStatus}
                    </span>
                  </p>
                  <p>
                    <span className="text-base-content/50">Sales Rep:</span>{" "}
                    <span className="font-medium">
                      {selectedOrder?.salesRep}
                    </span>
                  </p>
                  <p>
                    <span className="text-base-content/50">Payment:</span>{" "}
                    <span className="font-medium text-success">
                      {selectedOrder?.paymentStatus}
                    </span>
                  </p>
                </div>
              </section>
            </div>

            {/* Ordered Products Table */}
            {/* <section>
              <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-3 text-xs">Order Items</h3>
              <div className="bg-base-200/30 rounded-xl border border-base-200 overflow-hidden">
                <table className="table table-sm w-full">
                  <thead className="bg-base-200/50">
                    <tr>
                      <th>Item</th>
                      <th>Price</th>
                      <th>Qty</th>
                      <th className="text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                <tbody>
 {selectedOrder?.items?.map((item, idx) => (
  <tr key={idx}>
    <td>
      <p className="font-semibold">
        {typeof item.productId === "object"
          ? item.productId?.productName
          : item.productName}
      </p>

      <p className="text-[10px] text-base-content/50 font-mono">
        {typeof item.productId === "object"
          ? item.productId?.sku
          : item.sku}
      </p>
    </td>

    <td>
      ₹{(item.retailPrice ?? item.sellingPrice ?? 0).toLocaleString()}
    </td>

    <td>{item.quantity}</td>

    <td className="text-right font-medium">
      ₹{(item.lineTotal ?? 0).toLocaleString()}
    </td>
  </tr>
))}
</tbody>
                  </tbody>
                  <tfoot>
                    <tr className="bg-base-200/30">
                      <td colSpan={3} className="text-right font-bold text-base-content/70">Grand Total</td>
                      <td className="text-right font-bold text-lg text-success">₹{selectedOrder?.orderValue?.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section> */}

            {/* Order Items */}
            <section>
              <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-3 text-xs">
                Order Items
              </h3>

              <div className="bg-base-200/30 rounded-xl border border-base-200 overflow-x-auto">
                <table className="table table-sm w-full">
                  <thead className="bg-base-200/50">
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Retail Price</th>
                      <th>Selling Price</th>
                      <th>Cost Price</th>
                      <th>Qty</th>
                      <th>Discount %</th>
                      <th>Tax %</th>
                      <th>Price</th>
                      <th className="text-right">Line Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedOrder?.items?.map((item: any, idx: number) => {
                      const sellingPrice = Number(
                        item.sellingPrice ?? item.unitPrice ?? 0,
                      );
                      const quantity = Number(item.quantity ?? 0);
                      const price = sellingPrice * quantity;

                      const discount = Number(item.discountPct ?? 0);
                      const tax = Number(item.taxPct ?? 0);

                      const afterDiscount = price - (price * discount) / 100;
                      const calculatedTotal =
                        afterDiscount + (afterDiscount * tax) / 100;

                      const formatPrice = (value: number) =>
                        `₹${value.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`;

                      return (
                        <tr key={idx}>
                          <td className="font-semibold">
                            {item.productName ||
                              (typeof item.productId === "object"
                                ? item.productId?.productName
                                : "Product")}
                          </td>

                          <td className="font-mono text-xs">
                            {item.sku || item.productCode || "-"}
                          </td>

                          <td>{formatPrice(Number(item.retailPrice ?? 0))}</td>

                          <td>{formatPrice(sellingPrice)}</td>

                          <td>{formatPrice(Number(item.costPrice ?? 0))}</td>

                          <td>{quantity}</td>

                          <td>{discount}%</td>

                          <td>{tax}%</td>

                          <td>{formatPrice(price)}</td>

                          <td className="text-right font-semibold">
                            {formatPrice(
                              Number(item.lineTotal ?? calculatedTotal),
                            )}
                          </td>
                        </tr>
                      );
                    })}

                    {(!selectedOrder?.items ||
                      selectedOrder.items.length === 0) && (
                      <tr>
                        <td
                          colSpan={10}
                          className="text-center py-5 text-base-content/50"
                        >
                          No products added.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Order Summary */}
            <section>
              <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-3 text-xs">
                Order Summary
              </h3>

              <div className="bg-base-200/30 border border-base-200 rounded-xl p-4 space-y-3 text-sm">
                {[
                  ["Subtotal", (selectedOrder as any)?.subtotal],
                  ["Item Discount", (selectedOrder as any)?.itemDiscount],
                  ["Overall Discount", (selectedOrder as any)?.summaryDiscount],
                  ["Tax", (selectedOrder as any)?.summaryTax],
                  ["Shipping Charges", (selectedOrder as any)?.shippingCharges],
                  ["Adjustment", (selectedOrder as any)?.adjustment],
                ].map(([label, value]: any) => (
                  <div key={label} className="flex justify-between gap-4">
                    <span className="text-base-content/60">{label}</span>
                    <span className="font-medium">
                      ₹
                      {Number(value ?? 0).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                ))}

                <div className="border-t border-base-300 pt-3 flex justify-between items-center">
                  <span className="font-bold">Grand Total</span>
                  <span className="text-xl font-bold text-success">
                    ₹
                    {Number(
                      selectedOrder?.grandTotal ??
                        selectedOrder?.orderValue ??
                        0,
                    ).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </section>

            {/* Payment Details */}
            <section>
              <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-3 text-xs">
                Payment Details
              </h3>

              <div className="grid grid-cols-2 gap-4 bg-base-200/30 border border-base-200 rounded-xl p-4 text-sm">
                <div>
                  <p className="text-xs text-base-content/50 mb-1">
                    Payment Terms
                  </p>
                  <p className="font-semibold">
                    {(selectedOrder as any)?.paymentTerms || "N/A"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-base-content/50 mb-1">
                    Payment Method
                  </p>
                  <p className="font-semibold">
                    {(selectedOrder as any)?.paymentMethod || "N/A"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-base-content/50 mb-1">
                    Advance Payment
                  </p>
                  <p className="font-semibold">
                    ₹
                    {Number(
                      (selectedOrder as any)?.advancePayment ?? 0,
                    ).toLocaleString("en-IN")}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-base-content/50 mb-1">
                    Outstanding
                  </p>
                  <p className="font-semibold text-warning">
                    ₹
                    {Number(
                      (selectedOrder as any)?.outstanding ??
                        Math.max(
                          0,
                          Number(
                            selectedOrder?.grandTotal ??
                              selectedOrder?.orderValue ??
                              0,
                          ) -
                            Number((selectedOrder as any)?.advancePayment ?? 0),
                        ),
                    ).toLocaleString("en-IN")}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-base-content/50 mb-1">
                    Payment Status
                  </p>
                  <p className="font-semibold">
                    {selectedOrder?.paymentStatus || "N/A"}
                  </p>
                </div>
              </div>
            </section>

            {/* Addresses */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-base-200/30 p-4 rounded-xl border border-base-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-base-content/50 mb-2">
                  Billing Address
                </h4>
                <p className="text-sm whitespace-pre-wrap">
                  {selectedOrder?.billingAddress ||
                    "No billing address available."}
                </p>
              </div>

              <div className="bg-base-200/30 p-4 rounded-xl border border-base-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-base-content/50 mb-2">
                  Shipping Address
                </h4>
                <p className="text-sm whitespace-pre-wrap">
                  {selectedOrder?.shippingAddress ||
                    "No shipping address available."}
                </p>
              </div>
            </section>

            {/* Notes */}
            <section className="grid grid-cols-2 gap-4">
              <div className="bg-warning/10 p-3 rounded-lg border border-warning/20">
                <h4 className="text-xs font-bold text-warning-content mb-1">
                  Internal Notes
                </h4>
                <p className="text-sm">
                  {selectedOrder?.notes?.internal ||
                    (selectedOrder as any)?.internalNotes ||
                    "No internal notes."}
                </p>
              </div>
              <div className="bg-info/10 p-3 rounded-lg border border-info/20">
                <h4 className="text-xs font-bold text-info-content mb-1">
                  Customer Notes
                </h4>
                <p className="text-sm">
                  {selectedOrder?.notes?.customer ||
                    (selectedOrder as any)?.customerNotes ||
                    "No notes from customer."}
                </p>
              </div>
            </section>

            {/* Activity Timeline */}
            <section>
              <h3 className="font-bold uppercase tracking-wider text-base-content/50 mb-4 text-xs">
                Activity Timeline
              </h3>
              <ul className="timeline timeline-vertical timeline-compact max-md:timeline-compact">
                <li>
                  <div className="timeline-middle">
                    <MdCheckCircle className="text-primary" />
                  </div>
                  <div className="timeline-end timeline-box bg-base-200 border-none shadow-sm text-sm">
                    <span className="font-semibold">Order Created</span>
                    <p className="text-xs text-base-content/50">
                      {" "}
                      {selectedOrder &&
                        new Date(selectedOrder.orderDate).toLocaleDateString(
                          "en-GB",
                        )}
                    </p>
                  </div>
                  <hr className="bg-primary" />
                </li>
                {selectedOrder?.orderStatus !== "Draft" &&
                  selectedOrder?.orderStatus !== "Pending" && (
                    <li>
                      <hr className="bg-primary" />
                      <div className="timeline-middle">
                        <MdCheckCircle className="text-primary" />
                      </div>
                      <div className="timeline-end timeline-box bg-base-200 border-none shadow-sm text-sm">
                        <span className="font-semibold">Order Approved</span>
                        <p className="text-xs text-base-content/50">
                          By Sales Manager
                        </p>
                      </div>
                      {selectedOrder?.orderStatus === "Completed" && (
                        <hr className="bg-primary" />
                      )}
                    </li>
                  )}
              </ul>
            </section>
          </div>
        </div>
      </div>

      {/* ── Modals ── */}
      <dialog className={`modal ${deleteModalOpen ? "modal-open" : ""}`}>
        <div className="modal-box">
          <h3 className="font-bold text-lg text-error flex items-center gap-2">
            <MdWarning /> Confirm Deletion
          </h3>
          <p className="py-4">
            Are you sure you want to delete this order? This action cannot be
            undone.
          </p>
          <div className="modal-action">
            <button
              className="btn btn-ghost"
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-error text-white"
              onClick={confirmDelete}
            >
              Yes, Delete
            </button>
          </div>
        </div>
      </dialog>

      <dialog className={`modal ${editModalOpen ? "modal-open" : ""}`}>
        <div className="modal-box max-w-6xl w-[95%] max-h-[92vh] p-0 overflow-hidden rounded-2xl bg-base-100 shadow-2xl">
          {orderToEdit && (
            <form onSubmit={handleEditSubmit}  className="flex flex-col max-h-[92vh] overflow-hidden">
              <div className="sticky top-0 z-20 bg-base-100 border-b border-base-300 px-6 py-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight">
                      Edit Order
                    </h3>
                    <p className="text-sm text-base-content/60 mt-1">
                      Update order details and manage your sales information.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-circle btn-ghost"
                    onClick={() => setEditModalOpen(false)}
                    aria-label="Close modal"
                  >
                    ✕
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-3 text-sm">
                  <span className="text-base-content/60">Order Number:</span>
                  <span className="font-semibold text-primary">
                    {orderToEdit.orderNumber}
                  </span>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Order Information */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100" >
                  <h4 className="font-semibold text-lg">Order Information</h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="form-control">
                      <label className="label">Sales Owner</label>
                      <select
                      className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                        value={orderToEdit?.salesRep || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev ? { ...prev, salesRep: e.target.value } : prev,
                          )
                        }
                      >
                        <option value="">Select Sales Owner</option>
                        {salesReps.map((rep: string, index: number) => (
                          <option key={index} value={rep}>
                            {rep}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-control">
                      <label className="label">Priority</label>
                      <select
                      className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                        value={orderToEdit?.priority || "Medium"}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev ? { ...prev, priority: e.target.value } : prev,
                          )
                        }
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Urgent">Urgent</option>
                      </select>
                    </div>

                    <div className="form-control">
                      <label className="label">Order Date</label>
                      <input
                        type="date"
                       className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.orderDate?.slice(0, 10) || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, orderDate: e.target.value }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Delivery Date</label>
                      <input
                        type="date"
                       className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.deliveryDate?.slice(0, 10) || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, deliveryDate: e.target.value }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Order Status</label>
                      <select
                       
                       className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                       
                        value={orderToEdit?.orderStatus || "Draft"}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, orderStatus: e.target.value }
                              : prev,
                          )
                        }
                      >
                        <option value="Draft">Draft</option>
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Customer Information */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100">
                  <h4 className="font-semibold text-lg">
                    Customer Information
                  </h4>

                  <div className="form-control">
                    <label className="label">Customer</label>
                    <select
                      className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                      value={orderToEdit?.customerId || ""}
                      onChange={(e) => handleEditCustomerChange(e.target.value)}
                    >
                      <option value="">Select Customer</option>
                      {customers.map((customer: any) => (
                        <option key={customer.id} value={customer.id}>
                          {customer.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="form-control">
                      <label className="label">Contact Person</label>
                      <input
                        disabled
                        className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.contactPerson || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, contactPerson: e.target.value }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Phone</label>
                      <input
                        disabled
                       className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.phone || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev ? { ...prev, phone: e.target.value } : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control md:col-span-2">
                      <label className="label">Email</label>
                      <input
                        disabled
                        type="email"
                        className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.email || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev ? { ...prev, email: e.target.value } : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Billing Address</label>
                      <textarea
                        disabled
                          className="textarea textarea-bordered w-full bg-base-200/60
text-base-content opacity-100 resize-none"
                        value={orderToEdit?.billingAddress || ""}
                        onChange={(e) =>
                          handleEditBillingChange(e.target.value)
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Shipping Address</label>
                      <textarea
                        disabled
                       className="textarea textarea-bordered w-full bg-base-200/60
text-base-content opacity-100 resize-none"
                        value={orderToEdit?.shippingAddress || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, shippingAddress: e.target.value }
                              : prev,
                          )
                        }
                      />
                    </div>
                  </div>

                
                </div>

                {/* Sales Items */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100">
                  <div className="flex justify-between items-center">
                    <h4 className="font-semibold text-lg">Sales Items</h4>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={addEditItem}
                    >
                      + Add Item
                    </button>
                  </div>

                  {(orderToEdit?.items || []).map(
                    (item: any, index: number) => (
                      <div
                        key={index}
                        className="border rounded-lg p-3 space-y-3"
                      >
                        <div className="flex justify-between items-center">
                          <h5 className="font-medium">Item {index + 1}</h5>

                          <button
                            type="button"
                            className="btn btn-error btn-xs"
                            disabled={(orderToEdit?.items || []).length <= 1}
                            onClick={() => removeEditItem(index)}
                          >
                            Remove
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="form-control">
                            <label className="label">Product</label>
                            <select
                              className="select select-bordered"
                              value={item.productId || ""}
                              onChange={(e) =>
                                handleEditProductChange(index, e.target.value)
                              }
                            >
                              <option value="">Select Product</option>
                              {productsData.map((product: any) => (
                                <option key={product.id} value={product.id}>
                                  {product.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="form-control">
                            <label className="label">SKU</label>
                            <input
                               className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.sku || ""}
                              readOnly
                            />
                          </div>
                          <div className="form-control">
                            <label className="label">Retail Price</label>
                            <input
                              type="number"
                               className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.retailPrice ?? 0}
                              readOnly
                            />
                          </div>
                          <div className="form-control">
                            <label className="label">Cost Price</label>
                            <input
                              type="number"
                                className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.costPrice ?? 0}
                              readOnly
                            />
                          </div>
                          <div className="form-control">
                            <label className="label">Available Stock</label>
                            <input
                              type="number"
                               className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.stock ?? 0}
                              readOnly
                            />
                          </div>

                          <div className="form-control">
                            <label className="label">Quantity</label>
                            <input
                              type="number"
                              min="1"
                                className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.quantity ?? 1}
                              onChange={(e) =>
                                handleEditItemChange(
                                  index,
                                  "quantity",
                                  Number(e.target.value),
                                )
                              }
                            />
                          </div>

                          <div className="form-control">
                            <label className="label">Selling Price</label>
                            <input
                              type="number"
                              className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.sellingPrice ?? 0}
                              onChange={(e) =>
                                handleEditItemChange(
                                  index,
                                  "sellingPrice",
                                  Number(e.target.value),
                                )
                              }
                            />
                          </div>

                          <div className="form-control">
                            <label className="label">Discount (%)</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                               className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.discountPct ?? 0}
                              onChange={(e) =>
                                handleEditItemChange(
                                  index,
                                  "discountPct",
                                  Number(e.target.value),
                                )
                              }
                            />
                          </div>

                          <div className="form-control">
                            <label className="label">Tax (%)</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                            className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={item.taxPct ?? 0}
                              onChange={(e) =>
                                handleEditItemChange(
                                  index,
                                  "taxPct",
                                  Number(e.target.value),
                                )
                              }
                            />
                          </div>

                          <div className="form-control">
                            <label className="label">Line Total</label>
                            <input
                             className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={(
                                (Number(item.sellingPrice) || 0) *
                                (Number(item.quantity) || 0) *
                                (1 - (Number(item.discountPct) || 0) / 100) *
                                (1 + (Number(item.taxPct) || 0) / 100)
                              ).toFixed(2)}
                              readOnly
                            />
                          </div>

                          <div className="form-control">
                            <label className="label">Profit</label>
                            <input
                              type="number"
                              className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                              value={(
                                ((Number(item.sellingPrice) || 0) -
                                  (Number(item.costPrice) || 0)) *
                                (Number(item.quantity) || 0)
                              ).toFixed(2)}
                              readOnly
                            />
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                </div>

                {/* Order Summary */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100">
                  <h4 className="font-semibold text-lg">Order Summary</h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="form-control">
                      <label className="label">Subtotal</label>
                      <input
                         className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={editSubtotal.toFixed(2)}
                        readOnly
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Discount</label>
                      <input
                        type="number"
                        min="0"
                        className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.summaryDiscount ?? 0}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? {
                                  ...prev,
                                  summaryDiscount: Number(e.target.value),
                                }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Additional Tax</label>
                      <input
                        type="number"
                        min="0"
                        className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.summaryTax ?? 0}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, summaryTax: Number(e.target.value) }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Shipping Charges</label>
                      <input
                        type="number"
                        min="0"
                         className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.shippingCharges ?? 0}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? {
                                  ...prev,
                                  shippingCharges: Number(e.target.value),
                                }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Adjustment</label>
                      <input
                        type="number"
                        className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.adjustment ?? 0}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, adjustment: Number(e.target.value) }
                              : prev,
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="border-t pt-3 flex justify-between items-center">
                    <span className="font-semibold">Grand Total</span>
                    <span className="font-bold text-xl">
                      ₹{editGrandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
                {/* Payment Information */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100">
                  <h4 className="font-semibold text-lg">Payment Information</h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="form-control">
                      <label className="label">Payment Terms</label>
                      <select
                       className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                        value={orderToEdit?.paymentTerms || "Immediate"}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, paymentTerms: e.target.value }
                              : prev,
                          )
                        }
                      >
                        <option value="Immediate">Immediate</option>
                        <option value="Net 15">Net 15</option>
                        <option value="Net 30">Net 30</option>
                        <option value="Net 45">Net 45</option>
                        <option value="Net 60">Net 60</option>
                      </select>
                    </div>

                    <div className="form-control">
                      <label className="label">Payment Method</label>
                      <select
                        className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                        value={orderToEdit?.paymentMethod || "Bank Transfer"}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, paymentMethod: e.target.value }
                              : prev,
                          )
                        }
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="Credit Card">Credit Card</option>
                        <option value="UPI">UPI</option>
                        <option value="Cheque">Cheque</option>
                      </select>
                    </div>

                    <div className="form-control">
                      <label className="label">Advance Payment</label>
                      <input
                        type="number"
                        min="0"
                         className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.advancePayment ?? 0}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? {
                                  ...prev,
                                  advancePayment: Number(e.target.value),
                                }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Outstanding Amount</label>
                      <input
                        className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={editOutstanding.toFixed(2)}
                        readOnly
                      />
                    </div>
                  </div>
                </div>
                {/* Delivery Information */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100">
                  <h4 className="font-semibold text-lg">
                    Delivery Information
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="form-control">
                      <label className="label">Delivery Method</label>
                      <select
                        className="select select-bordered w-full bg-base-100
text-base-content border-base-300
focus:outline-none focus:border-primary
focus:ring-2 focus:ring-primary/20
hover:border-primary/50 transition-colors"
                        value={orderToEdit?.deliveryMethod || "Courier"}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, deliveryMethod: e.target.value }
                              : prev,
                          )
                        }
                      >
                        <option value="Courier">Courier</option>
                        <option value="Company Vehicle">Company Vehicle</option>
                        <option value="Customer Pickup">Customer Pickup</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div className="form-control">
                      <label className="label">Tracking Number</label>
                      <input
                       className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={orderToEdit?.trackingNumber || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? { ...prev, trackingNumber: e.target.value }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control">
                      <label className="label">Expected Delivery Date</label>
                      <input
                        type="date"
                         className="input input-bordered w-full bg-base-200/60 
text-base-content opacity-100 "
                        value={
                          orderToEdit?.expectedDeliveryDate?.slice(0, 10) || ""
                        }
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? {
                                  ...prev,
                                  expectedDeliveryDate: e.target.value,
                                }
                              : prev,
                          )
                        }
                      />
                    </div>

                    <div className="form-control md:col-span-2">
                      <label className="label">Delivery Instructions</label>
                      <textarea
                       className="textarea textarea-bordered w-full bg-base-200/60
text-base-content opacity-100 resize-none"
                        value={orderToEdit?.deliveryInstructions || ""}
                        onChange={(e) =>
                          setOrderToEdit((prev: any) =>
                            prev
                              ? {
                                  ...prev,
                                  deliveryInstructions: e.target.value,
                                }
                              : prev,
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
                {/* Notes & Attachments */}
                <div className="border border-base-300 rounded-xl p-5 space-y-4 bg-base-100">
                  <h4 className="font-semibold text-lg">Notes & Attachments</h4>

                  <div className="form-control">
                    <label className="label">Internal Notes</label>
                    <textarea
                     className="textarea textarea-bordered w-full bg-base-200/60
text-base-content opacity-100 resize-none"
                      value={orderToEdit?.internalNotes || ""}
                      onChange={(e) =>
                        setOrderToEdit((prev: any) =>
                          prev
                            ? { ...prev, internalNotes: e.target.value }
                            : prev,
                        )
                      }
                      placeholder="Add internal notes..."
                    />
                  </div>

                  <div className="form-control">
                    <label className="label">Customer Notes</label>
                    <textarea
                    className="textarea textarea-bordered w-full bg-base-200/60
text-base-content opacity-100 resize-none"
                      value={orderToEdit?.customerNotes || ""}
                      onChange={(e) =>
                        setOrderToEdit((prev: any) =>
                          prev
                            ? { ...prev, customerNotes: e.target.value }
                            : prev,
                        )
                      }
                      placeholder="Add notes for customer..."
                    />
                  </div>
                </div>

              </div>
              </div>
              
                <div className="sticky bottom-0 z-20 bg-base-100 border-t border-base-300 px-6 py-4">
                  <div className="flex justify-end items-center gap-3">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setEditModalOpen(false)}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary min-w-36"
                      disabled={updateMutation.isPending}
                    >
                      {updateMutation.isPending ? (
                        <>
                          <span className="loading loading-spinner loading-sm"></span>
                          Saving...
                        </>
                      ) : (
                        "Save Changes"
                      )}
                    </button>
                  </div>
                </div>
            </form>
          )}
        </div>
      </dialog>

      <dialog className={`modal ${bulkDeleteModalOpen ? "modal-open" : ""}`}>
        <div className="modal-box">
          <h3 className="font-bold text-lg text-error flex items-center gap-2">
            <MdWarning /> Confirm Bulk Delete
          </h3>
          <p className="py-4">
            Are you sure you want to delete {Object.keys(rowSelection).length}{" "}
            selected orders? This action cannot be undone.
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
              Yes, Delete All
            </button>
          </div>
        </div>
      </dialog>

      <dialog className={`modal ${bulkStatusModalOpen ? "modal-open" : ""}`}>
        <div className="modal-box">
          <h3 className="font-bold text-lg mb-4">
            Update Status for Selected Orders
          </h3>
          <div className="form-control w-full">
            <label className="label">
              <span className="label-text font-semibold">New Status</span>
            </label>
            <select
              className="select select-bordered ml-3"
              value={newStatus}
              onChange={(e) =>
                setNewStatus(e.target.value as Order["orderStatus"])
              }
            >
              <option value="Draft">Draft</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div className="modal-action">
            <button
              className="btn btn-ghost"
              onClick={() => setBulkStatusModalOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleBulkStatusUpdate}
            >
              Update Status
            </button>
          </div>
        </div>
      </dialog>

      <dialog className={`modal ${successModalOpen ? "modal-open" : ""}`}>
        <div className="modal-box flex flex-col items-center justify-center p-8">
          <MdCheckCircle className="text-success w-16 h-16 mb-4" />
          <h3 className="font-bold text-xl text-center mb-2">Success!</h3>
          <p className="text-base-content/80 text-center">{successMessage}</p>
          <div className="modal-action mt-6 w-full justify-center">
            <button
              className="btn btn-primary px-8"
              onClick={() => setSuccessModalOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
