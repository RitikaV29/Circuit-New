const Order = require("../models/order.model");
const Product = require("../models/Product.model");
const { sendEmailNotification } = require("../utils/notifier");
const mongoose = require("mongoose");
const logger = require("../common/libs/logger");

// ============================================================
// Helper: Get Organization ID
// ============================================================

const getOrganizationId = (req) => {
  return req.organizationId || req.organization || req.tenantId;
};

// ============================================================
// Helper: Generate Order Number
// ============================================================

const generateOrderNumber = async (organizationId) => {
  const year = new Date().getFullYear();

  const count = await Order.countDocuments({
    organization: organizationId,
  });

  return `SO-${year}-${(count + 1).toString().padStart(5, "0")}`;
};

// ============================================================
// Helper: Escape RegExp Special Characters
// ============================================================

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ============================================================
// Helper: Resolve Product by ID, Code, SKU, or Name
// ============================================================

const resolveOrderItemProduct = async (item, organizationId) => {
  if (item.productId) {
    if (!mongoose.Types.ObjectId.isValid(item.productId)) {
      throw new Error(`Invalid product ID: ${item.productId}`);
    }
    return Product.findOne({
      _id: item.productId,
      organization: organizationId,
    });
  }

  const codeCandidate = String(item.productCode || item.sku || "").trim();
  if (codeCandidate) {
    const byCode = await Product.findOne({
      organization: organizationId,
      productCode: { $regex: `^${escapeRegex(codeCandidate)}$`, $options: "i" },
    });
    if (byCode) return byCode;
  }

  const nameCandidate = String(item.productName || item.product || "").trim();
  if (nameCandidate) {
    const byName = await Product.findOne({
      organization: organizationId,
      productName: { $regex: `^${escapeRegex(nameCandidate)}$`, $options: "i" },
    });
    if (byName) return byName;
  }

  if (!codeCandidate && !nameCandidate) {
    throw new Error("Product ID, Product Code/SKU, or Product Name is required for every order item.");
  }

  return null;
};

// ============================================================
// Helper: Validate Order Items
// ============================================================

const validateOrderItems = async (items, organizationId) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Order must contain at least one product.");
  }

  for (const item of items) {
    const product = await resolveOrderItemProduct(item, organizationId);

    if (!product) {
      const refLabel = item.productId || item.productCode || item.sku || item.productName || item.product;
      throw new Error(`Product not found: ${refLabel}`);
    }

    if (product.status !== "Active") {
      throw new Error(
        `Product "${product.productName}" is not active.`
      );
    }

    item.productId = product._id;

    // Auto-populate snapshot fields from product if missing
    item.productName = item.productName || item.product || product.productName;
    item.productCode = item.productCode || product.productCode || item.sku || product.sku || "PROD";
    item.sku = item.sku || product.sku || product.productCode || "";
    item.productType = item.productType || product.productType || "Other";
    item.unitPrice = Number(item.unitPrice ?? item.sellingPrice ?? item.price ?? product.sellingPrice ?? product.unitPrice ?? 0);
    item.quantity = Number(item.quantity ?? item.qty) || 1;
    item.discountPct = Number(item.discountPct ?? item.discount ?? 0);
    item.taxPct = Number(item.taxPct ?? item.tax ?? 0);

    const subtotal = item.unitPrice * item.quantity;
    const discountAmount = subtotal * (item.discountPct / 100);
    const afterDisc = subtotal - discountAmount;
    const taxAmount = afterDisc * (item.taxPct / 100);

    item.lineSubtotal = item.lineSubtotal !== undefined ? Number(item.lineSubtotal) : subtotal;
    item.lineDiscount = item.lineDiscount !== undefined ? Number(item.lineDiscount) : discountAmount;
    item.lineTax = item.lineTax !== undefined ? Number(item.lineTax) : taxAmount;
    item.lineTotal = item.lineTotal !== undefined ? Number(item.lineTotal) : (afterDisc + taxAmount);
  }
};

// ============================================================
// Create New Order
// ============================================================

// exports.createOrder = async (req, res) => {
//   try {
//     const organizationId = getOrganizationId(req);

//     if (!organizationId) {
//       return res.status(400).json({
//         success: false,
//         message: "Organization ID is required.",
//       });
//     }

//     if (!mongoose.Types.ObjectId.isValid(organizationId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid organization ID.",
//       });
//     }

//     const orderData = {
//       ...req.body,
//       organization: organizationId,
//     };

//     // Accept frontend aliases consistently with updateOrder
//     if (orderData.orderStatus !== undefined && orderData.status === undefined) {
//       orderData.status = orderData.orderStatus;
//       delete orderData.orderStatus;
//     }
//     if (orderData.salesRep !== undefined && orderData.salesOwner === undefined) {
//       orderData.salesOwner = orderData.salesRep;
//       delete orderData.salesRep;
//     }
//     if (orderData.orderValue !== undefined && orderData.grandTotal === undefined) {
//       orderData.grandTotal = Number(orderData.orderValue);
//       delete orderData.orderValue;
//     }

//     // Build items array if a flat CSV/import payload provided product/sku directly
//     if ((!Array.isArray(orderData.items) || orderData.items.length === 0) && (orderData.product || orderData.productName || orderData.productCode || orderData.sku)) {
//       orderData.items = [
//         {
//           productName: orderData.productName || orderData.product,
//           productCode: orderData.productCode || orderData.sku,
//           sku: orderData.sku,
//           unitPrice: orderData.unitPrice ?? orderData.sellingPrice ?? orderData.price,
//           quantity: orderData.quantity ?? orderData.qty ?? 1,
//           discountPct: orderData.discountPct ?? orderData.discount ?? 0,
//           taxPct: orderData.taxPct ?? orderData.tax ?? 0,
//           lineTotal: orderData.lineTotal,
//         },
//       ];
//     }

//     // Normalize common import enum aliases
//     if (String(orderData.status || "").trim().toLowerCase() === "confirmed") {
//       orderData.status = "Approved";
//     }
//     const rawPayStatus = String(orderData.paymentStatus || "").trim().toLowerCase();
//     if (rawPayStatus === "failed" || rawPayStatus === "pending") {
//       orderData.paymentStatus = "Unpaid";
//     }

//     // --------------------------------------------------------
//     // Generate Order Number
//     // --------------------------------------------------------

//     if (!orderData.orderNumber) {
//       orderData.orderNumber =
//         await generateOrderNumber(organizationId);
//     }

//     // --------------------------------------------------------
//     // Validate Customer ID
//     // --------------------------------------------------------

//     if (
//       orderData.customerId &&
//       !mongoose.Types.ObjectId.isValid(orderData.customerId)
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid customer ID.",
//       });
//     }

//     if (!orderData.customerId) {
//       orderData.customerId = req.user?._id || req.user?.userId;
//     }

//     if (!orderData.salesOwner) {
//       orderData.salesOwner = req.user?.name || "Sales Admin";
//     }

//     if (!orderData.billingAddress) {
//       orderData.billingAddress = typeof req.body.address === 'string' ? req.body.address : "Company Headquarters";
//     }

//     // --------------------------------------------------------
//     // Validate Order Items
//     // --------------------------------------------------------

//     await validateOrderItems(
//       orderData.items,
//       organizationId
//     );

//     let subtotal = 0;
//     let discountTotal = 0;
//     let taxTotal = 0;

//     for (const item of orderData.items) {
//       item.lineSubtotal = item.unitPrice * item.quantity;
//       item.lineDiscount = item.lineSubtotal * ((item.discountPct || 0) / 100);
//       item.lineTax = (item.lineSubtotal - item.lineDiscount) * ((item.taxPct || 0) / 100);
//       item.lineTotal = item.lineSubtotal - item.lineDiscount + item.lineTax;

//       subtotal += item.lineSubtotal;
//       discountTotal += item.lineDiscount;
//       taxTotal += item.lineTax;
//     }

//     if (orderData.subtotal === undefined) orderData.subtotal = subtotal;
//     if (orderData.discountTotal === undefined) orderData.discountTotal = discountTotal;
//     if (orderData.taxTotal === undefined) orderData.taxTotal = taxTotal;
//     if (orderData.grandTotal === undefined) orderData.grandTotal = subtotal - discountTotal + taxTotal;
//     if (orderData.totalAmount === undefined) orderData.totalAmount = orderData.grandTotal;

//     // --------------------------------------------------------
//     // Remove Physical Product Fields
//     // --------------------------------------------------------

//     delete orderData.tenantId;
//     delete orderData.deliveryDate;
//     delete orderData.shippingAddress;
//     delete orderData.sameAsBilling;
//     delete orderData.shippingCharges;
//     delete orderData.deliveryMethod;
//     delete orderData.trackingNumber;
//     delete orderData.expectedDeliveryDate;
//     delete orderData.deliveryStatus;

//     // --------------------------------------------------------
//     // Create Order
//     // --------------------------------------------------------

//     const order = new Order(orderData);

//     await order.save();

//     // --------------------------------------------------------
//     // Populate Product References
//     // --------------------------------------------------------

//     await order.populate(
//       "items.productId",
//       "productName productCode productType version"
//     );

//     res.status(201).json({
//       success: true,
//       data: order,
//       message: "Software order created successfully.",
//     });
//   } catch (error) {
//     console.error(
//       "Error creating software order:",
//       error
//     );

//     if (error.code === 11000) {
//       return res.status(409).json({
//         success: false,
//         message: "An order with this order number already exists.",
//       });
//     }

//     const isClientError =
//       error.name === "ValidationError" ||
//       error.name === "CastError" ||
//       /Order must contain|Product|Invalid product/i.test(error.message || "");

//     res.status(isClientError ? 400 : 500).json({
//       success: false,
//       message:
//         error.message ||
//         "Failed to create software order.",
//     });
//   }
// };
exports.createOrder = async (req, res) => {
  try {
    const organizationId = getOrganizationId(req);

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organization not found",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(organizationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID",
      });
    }

    const userId = req.user?.id || req.user?._id || req.user?.userId;
    const role = req.user?.role?.toLowerCase();

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const orderData = {
      ...req.body,
      organization: organizationId,
    };

    // Handle frontend field aliases
    if (orderData.orderStatus && !orderData.status) {
      orderData.status = orderData.orderStatus;
    }

    if (orderData.salesRep && !orderData.salesOwner) {
      orderData.salesOwner = orderData.salesRep;
    }

    if (orderData.orderValue && !orderData.grandTotal) {
      orderData.grandTotal = orderData.orderValue;
    }

    // Employee can create orders only under their own ID
    if (role === "employee") {
      orderData.salesOwner = userId;
    }

    // Validate Sales Owner ObjectId
    if (
      !orderData.salesOwner ||
      !mongoose.Types.ObjectId.isValid(orderData.salesOwner)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid sales representative",
      });
    }

    orderData.salesOwner = new mongoose.Types.ObjectId(
      orderData.salesOwner
    );

    // Generate order number
    if (!orderData.orderNumber) {
      orderData.orderNumber = await generateOrderNumber(organizationId);
    }

    // Validate Customer
    if (
      !orderData.customerId ||
      !mongoose.Types.ObjectId.isValid(orderData.customerId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid customer",
      });
    }

    // Normalize status
    if (orderData.status) {
      const status = String(orderData.status).trim().toLowerCase();

      const statusMap = {
        confirmed: "Approved",
        pending: "Pending",
        draft: "Draft",
        approved: "Approved",
        shipped: "Shipped",
        delivered: "Delivered",
        processing: "Processing",
        completed: "Completed",
        cancelled: "Cancelled",
        "on hold": "On Hold",
        "pending approval": "Pending Approval",
        "awaiting payment": "Awaiting Payment",
      };

      orderData.status = statusMap[status] || orderData.status;
    }

    // Normalize payment status
    if (orderData.paymentStatus) {
      const paymentStatus = String(
        orderData.paymentStatus
      ).trim().toLowerCase();

      const paymentStatusMap = {
        paid: "Paid",
        unpaid: "Unpaid",
        pending: "Unpaid",
        failed: "Unpaid",
        partial: "Partial",
        refunded: "Refunded",
      };

      orderData.paymentStatus =
        paymentStatusMap[paymentStatus] || orderData.paymentStatus;
    }

    // Billing address fallback
    if (!orderData.billingAddress) {
      orderData.billingAddress =
        req.body.address || "Company Headquarters";
    }

    // Validate order items
    if (!Array.isArray(orderData.items) || orderData.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one order item is required",
      });
    }

    await validateOrderItems(orderData.items, organizationId);

    // Calculate item totals
    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;

    orderData.items = orderData.items.map((item) => {
      const quantity = Number(item.quantity) || 1;
      const unitPrice = Number(item.unitPrice) || 0;
      const discountPct = Number(item.discountPct) || 0;
      const taxPct = Number(item.taxPct) || 0;

      const lineSubtotal = unitPrice * quantity;
      const lineDiscount = (lineSubtotal * discountPct) / 100;
      const taxableAmount = lineSubtotal - lineDiscount;
      const lineTax = (taxableAmount * taxPct) / 100;
      const lineTotal = taxableAmount + lineTax;

      subtotal += lineSubtotal;
      discountTotal += lineDiscount;
      taxTotal += lineTax;

      return {
        ...item,
        quantity,
        unitPrice,
        discountPct,
        taxPct,
        lineSubtotal,
        lineDiscount,
        lineTax,
        lineTotal,
      };
    });

    // Save totals according to schema fields
    orderData.subtotal = subtotal;
    orderData.summaryDiscount =
      Number(orderData.summaryDiscount) || discountTotal;
    orderData.summaryTax =
      Number(orderData.summaryTax) || taxTotal;

    orderData.grandTotal =
      subtotal -
      orderData.summaryDiscount +
      orderData.summaryTax +
      (Number(orderData.adjustment) || 0);

    // Remove unsupported fields
    delete orderData.tenantId;
    delete orderData.deliveryDate;
    delete orderData.shippingAddress;
    delete orderData.sameAsBilling;
    delete orderData.shippingCharges;
    delete orderData.deliveryMethod;
    delete orderData.trackingNumber;
    delete orderData.expectedDeliveryDate;
    delete orderData.deliveryStatus;
    delete orderData.orderStatus;
    delete orderData.salesRep;
    delete orderData.orderValue;

    const newOrder = new Order(orderData);

    await newOrder.save();

    const populatedOrder = await Order.findById(newOrder._id)
      .populate("salesOwner", "name email")
      .populate(
        "items.productId",
        "productName productCode productType version"
      );

    return res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: populatedOrder,
    });

  } catch (error) {
    console.error("Create Order Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Order number already exists",
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create order",
      error: error.message,
    });
  }
};
// ============================================================
// Get All Orders
// ============================================================

// exports.getAllOrders = async (req, res) => {
//   try {
//     const organizationId = getOrganizationId(req);

//     if (!organizationId) {
//       return res.status(400).json({
//         success: false,
//         message: "Organization ID is required.",
//       });
//     }

//     const orders = await Order.find({
//       organization: organizationId,
//     })
//       // .populate(
//       //   "customerId",
//       //   "customerName email phone"
//       // )
//       .populate(
//         "items.productId",
//         "productName productCode productType version"
//       )
//       .sort({
//         createdAt: -1,
//       });

//     // --------------------------------------------------------
//     // Frontend Compatibility Mapping
//     // --------------------------------------------------------

//     const mappedOrders = orders.map((order) => {
//       const orderObj = order.toObject();

//       orderObj.id = orderObj._id;

//       // Keep frontend aliases if your existing UI uses them
//       orderObj.orderValue = orderObj.grandTotal;
//       orderObj.orderStatus = orderObj.status;
//       orderObj.salesRep = orderObj.salesOwner;

//       orderObj.notes = {
//         internal: orderObj.internalNotes || "",
//         customer: orderObj.customerNotes || "",
//       };

//       return orderObj;
//     });

//     res.status(200).json({
//       success: true,
//       data: mappedOrders,
//     });
//   } catch (error) {
//     console.error(
//       "Error fetching software orders:",
//       error
//     );

//     res.status(500).json({
//       success: false,
//       message: "Failed to fetch orders.",
//     });
//   }
// };
exports.getAllOrders = async (req, res) => {
  try {
    const organizationId = getOrganizationId(req);

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organization not found",
      });
    }

    const userId = req.user?.id || req.user?._id || req.user?.userId;
    const role = req.user?.role?.toLowerCase();

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    // Organization-wise filtering
    const query = {
      organization: organizationId,
    };

    // Employee can see only their own orders
    if (role === "employee") {
      query.salesOwner = userId;
    }

    const orders = await Order.find(query)
      .populate("salesOwner", "name email")
      .populate(
        "items.productId",
        "productName productCode productType version"
      )
      .sort({ createdAt: -1 });

    const mappedOrders = orders.map((order) => {
      const orderObj = order.toObject();

      return {
        ...orderObj,
        id: orderObj._id,
        orderValue: orderObj.grandTotal,
        orderStatus: orderObj.status,
        salesRep: orderObj.salesOwner,
        notes: {
          internal: orderObj.internalNotes || "",
          customer: orderObj.customerNotes || "",
        },
      };
    });

    return res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      data: mappedOrders,
    });

  } catch (error) {
    console.error("Get All Orders Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders",
      error: error.message,
    });
  }
};
// ============================================================
// Get Single Order
// ============================================================

exports.getOrderById = async (req, res) => {
  try {
    const organizationId = getOrganizationId(req);

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organization ID is required.",
      });
    }

    const orderId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      organization: organizationId,
    })
      .populate(
        "customerId",
        "name email phone"
      )
      .populate(
        "items.productId",
        "productName productCode productType version"
      );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const orderObj = order.toObject();

    orderObj.id = orderObj._id;
    orderObj.orderValue = orderObj.grandTotal;
    orderObj.orderStatus = orderObj.status;
    orderObj.salesRep = orderObj.salesOwner;

    orderObj.notes = {
      internal: orderObj.internalNotes || "",
      customer: orderObj.customerNotes || "",
    };

    res.status(200).json({
      success: true,
      data: orderObj,
    });
  } catch (error) {
    console.error(
      "Error fetching software order:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Failed to fetch order.",
    });
  }
};

// ============================================================
// Update Order
// ============================================================

// exports.updateOrder = async (req, res) => {
//   try {
//     const organizationId = getOrganizationId(req);
//     const orderId = req.params.id;

//     // --------------------------------------------------------
//     // Validate Organization
//     // --------------------------------------------------------

//     if (!organizationId) {
//       return res.status(400).json({
//         success: false,
//         message: "Organization ID is required.",
//       });
//     }

//     // --------------------------------------------------------
//     // Validate Order ID
//     // --------------------------------------------------------

//     if (!mongoose.Types.ObjectId.isValid(orderId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid order ID.",
//       });
//     }

//     logger.info(`Attempting to update software order: ${orderId}`, {
//       organizationId,
//     });

//     // --------------------------------------------------------
//     // Clone Request Body
//     // --------------------------------------------------------

//     const updateData = {
//       ...req.body,
//     };

//     // --------------------------------------------------------
//     // FRONTEND COMPATIBILITY ALIASES
//     // --------------------------------------------------------
//     // GET response currently exposes:
//     //
//     // orderStatus -> status
//     // salesRep    -> salesOwner
//     // orderValue  -> grandTotal
//     // notes       -> internalNotes/customerNotes
//     //
//     // Convert these aliases before updating MongoDB.
//     // --------------------------------------------------------

//     if (updateData.orderStatus !== undefined) {
//       updateData.status = updateData.orderStatus;

//       delete updateData.orderStatus;
//     }

//     if (updateData.salesRep !== undefined) {
//       updateData.salesOwner = updateData.salesRep;

//       delete updateData.salesRep;
//     }

//     if (updateData.orderValue !== undefined) {
//       updateData.grandTotal = updateData.orderValue;

//       delete updateData.orderValue;
//     }

//     // --------------------------------------------------------
//     // NOTES COMPATIBILITY
//     // --------------------------------------------------------

//     if (updateData.notes) {
//       if (
//         updateData.notes.internal !== undefined &&
//         updateData.internalNotes === undefined
//       ) {
//         updateData.internalNotes = updateData.notes.internal;
//       }

//       if (
//         updateData.notes.customer !== undefined &&
//         updateData.customerNotes === undefined
//       ) {
//         updateData.customerNotes = updateData.notes.customer;
//       }

//       delete updateData.notes;
//     }

//     // --------------------------------------------------------
//     // PREVENT ORGANIZATION / TENANT MANIPULATION
//     // --------------------------------------------------------

//     delete updateData.organization;
//     delete updateData.organizationId;
//     delete updateData.tenantId;

//     // --------------------------------------------------------
//     // PREVENT IMMUTABLE FIELD CHANGES
//     // --------------------------------------------------------

//     delete updateData._id;
//     delete updateData.id;
//     delete updateData.__v;

//     delete updateData.orderNumber;
//     delete updateData.createdAt;
//     delete updateData.updatedAt;

//     // --------------------------------------------------------
//     // REMOVE OLD PHYSICAL PRODUCT FIELDS
//     // --------------------------------------------------------

//     delete updateData.deliveryDate;
//     delete updateData.expectedDeliveryDate;
//     delete updateData.shippingAddress;
//     delete updateData.sameAsBilling;
//     delete updateData.shippingCharges;
//     delete updateData.deliveryMethod;
//     delete updateData.trackingNumber;
//     delete updateData.deliveryStatus;

//     // --------------------------------------------------------
//     // REMOVE OLD PRODUCT / INVENTORY FIELDS
//     // --------------------------------------------------------

//     delete updateData.products;
//     delete updateData.stockQuantity;
//     delete updateData.stockStatus;
//     delete updateData.warehouse;
//     delete updateData.uom;

//     // --------------------------------------------------------
//     // VALIDATE SOFTWARE ORDER ITEMS
//     // --------------------------------------------------------

//   if (updateData.items !== undefined) {
//   if (!Array.isArray(updateData.items)) {
//     return res.status(400).json({
//       success: false,
//       message: "Order items must be an array.",
//     });
//   }

//   if (updateData.items.length === 0) {
//     return res.status(400).json({
//       success: false,
//       message:
//         "At least one software product is required.",
//     });
//   }

//   // ------------------------------------------------------
//   // Normalize populated productId
//   // ------------------------------------------------------
//   //
//   // GET order can return:
//   //
//   // productId: {
//   //   _id: "...",
//   //   productName: "...",
//   //   ...
//   // }
//   //
//   // But database validation requires:
//   //
//   // productId: "..."
//   //
//   // ------------------------------------------------------

//   updateData.items = updateData.items.map((item) => {
//     const normalizedItem = {
//       ...item,
//     };

//     if (
//       normalizedItem.productId &&
//       typeof normalizedItem.productId === "object"
//     ) {
//       normalizedItem.productId =
//         normalizedItem.productId._id ||
//         normalizedItem.productId.id;
//     }

//     return normalizedItem;
//   });

//   await validateOrderItems(
//     updateData.items,
//     organizationId
//   );
// }

//     // --------------------------------------------------------
//     // VALIDATE STATUS
//     // --------------------------------------------------------

//     const allowedStatuses = [
//       "Draft",
//       "Pending",
//       "Pending Approval",
//       "Approved",
//       "Shipped",
//       "Delivered",
//       "Processing",
//       "Awaiting Payment",
//       "Completed",
//       "Cancelled",
//       "On Hold",
//       "Unpaid",
//       "Partially Paid",
//       "Paid",
//       "Refunded",
//       "Partially Refunded",
//     ];

//     if (
//       updateData.status !== undefined &&
//       !allowedStatuses.includes(updateData.status)
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: `Invalid order status: ${updateData.status}`,
//       });
//     }

//     // --------------------------------------------------------
//     // VALIDATE PRIORITY
//     // --------------------------------------------------------

//     const allowedPriorities = [
//       "Low",
//       "Medium",
//       "High",
//       "Urgent",
//     ];

//     if (
//       updateData.priority !== undefined &&
//       !allowedPriorities.includes(updateData.priority)
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: `Invalid priority: ${updateData.priority}`,
//       });
//     }

//     // --------------------------------------------------------
//     // VALIDATE PAYMENT STATUS
//     // --------------------------------------------------------

//     const allowedPaymentStatuses = [
//       "Unpaid",
//       "Partially Paid",
//       "Paid",
//       "Refunded",
//       "Partially Refunded",
//     ];

//     if (
//       updateData.paymentStatus !== undefined &&
//       !allowedPaymentStatuses.includes(
//         updateData.paymentStatus
//       )
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: `Invalid payment status: ${updateData.paymentStatus}`,
//       });
//     }

//     // --------------------------------------------------------
//     // VALIDATE PROVISIONING STATUS
//     // --------------------------------------------------------

//     const allowedProvisioningStatuses = [
//       "Pending",
//       "Processing",
//       "Provisioned",
//       "Failed",
//     ];

//     if (
//       updateData.provisioningStatus !== undefined &&
//       !allowedProvisioningStatuses.includes(
//         updateData.provisioningStatus
//       )
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: `Invalid provisioning status: ${updateData.provisioningStatus}`,
//       });
//     }

//     // --------------------------------------------------------
//     // VALIDATE DELIVERY TYPE
//     // --------------------------------------------------------

//     const allowedDeliveryTypes = [
//       "Instant Download",
//       "Email",
//       "License Key",
//       "Domain Activation",
//       "Manual Activation",
//       "Account Provisioning",
//     ];

//     if (
//       updateData.deliveryType !== undefined &&
//       !allowedDeliveryTypes.includes(
//         updateData.deliveryType
//       )
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: `Invalid delivery type: ${updateData.deliveryType}`,
//       });
//     }

//     // --------------------------------------------------------
//     // VALIDATE PAYMENT METHOD
//     // --------------------------------------------------------

//     const allowedPaymentMethods = [
//       "Cash",
//       "Card",
//       "Credit Card",
//       "UPI",
//       "Bank Transfer",
//       "Cheque",
//       "Online",
//       "Other",
//     ];

//     if (
//       updateData.paymentMethod !== undefined &&
//       !allowedPaymentMethods.includes(
//         updateData.paymentMethod
//       )
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: `Invalid payment method: ${updateData.paymentMethod}`,
//       });
//     }

//     if (updateData.items && Array.isArray(updateData.items)) {
//       await validateOrderItems(updateData.items, organizationId);
//     }

//     // --------------------------------------------------------
//     // PREVENT CLIENT FROM MANUALLY CHANGING PROVISIONED DATE
//     // --------------------------------------------------------

//     delete updateData.provisionedAt;

//     // --------------------------------------------------------
//     // FIND ORDER
//     // --------------------------------------------------------

//     const existingOrder = await Order.findOne({
//       _id: orderId,
//       organization: organizationId,
//     });

//     if (!existingOrder) {
//       logger.warn("Update failed: Order not found", {
//         orderId,
//         organizationId,
//       });

//       return res.status(404).json({
//         success: false,
//         message: "Order not found.",
//       });
//     }

//     // --------------------------------------------------------
//     // HANDLE PROVISIONING DATE
//     // --------------------------------------------------------
//     // When provisioningStatus becomes Provisioned,
//     // automatically set provisionedAt.
//     // --------------------------------------------------------

//     if (
//       updateData.provisioningStatus ===
//       "Provisioned"
//     ) {
//       updateData.provisionedAt = new Date();
//     }

//     // --------------------------------------------------------
//     // UPDATE ORDER
//     // --------------------------------------------------------

//     const order = await Order.findOneAndUpdate(
//       {
//         _id: orderId,
//         organization: organizationId,
//       },
//       {
//         $set: updateData,
//       },
//       {
//         new: true,
//         runValidators: true,
//       }
//     ).populate(
//       "items.productId",
//       "productName productCode productType version"
//     );

//     logger.info(`order : ${order}`);

//     // --------------------------------------------------------
//     // SAFETY CHECK
//     // --------------------------------------------------------

//     if (!order) {
//       logger.warn(
//         "Update failed after validation: Order not found",
//         {
//           orderId,
//           organizationId,
//         }
//       );

//       return res.status(404).json({
//         success: false,
//         message: "Order not found.",
//       });
//     }

//     // --------------------------------------------------------
//     // LOG SUCCESS
//     // --------------------------------------------------------

//     logger.info(
//       `Software order updated successfully: ${orderId}`,
//       {
//         organizationId,
//       }
//     );

//     // --------------------------------------------------------
//     // RESPONSE
//     // --------------------------------------------------------

//     return res.status(200).json({
//       success: true,
//       data: order,
//       message: "Software order updated successfully.",
//     });
//   } catch (error) {
//     logger.error(
//       "Error updating software order:",
//       {
//         orderId: req.params.id,
//         error: error.message,
//         stack: error.stack,
//       }
//     );

//     return res.status(500).json({
//       success: false,
//       message:
//         error.message ||
//         "Failed to update software order.",
//     });
//   }
// };
exports.updateOrder = async (req, res) => {
  try {
    const organizationId = getOrganizationId(req);
    const orderId = req.params.id;

    const userId =
      req.user?.id || req.user?._id || req.user?.userId;

    const role = req.user?.role?.toLowerCase();

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organization ID is required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    if (
      !userId ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    logger.info(`Attempting to update software order: ${orderId}`, {
      organizationId,
    });

    const updateData = { ...req.body };

    // --------------------------------------------------------
    // FRONTEND COMPATIBILITY ALIASES
    // --------------------------------------------------------

    if (updateData.orderStatus !== undefined) {
      updateData.status = updateData.orderStatus;
      delete updateData.orderStatus;
    }

    // if (updateData.salesRep !== undefined) {
    //   updateData.salesOwner = updateData.salesRep;
    //   delete updateData.salesRep;
    // }
    if (
  updateData.salesOwner === undefined &&
  updateData.salesRep !== undefined
) {
  updateData.salesOwner = updateData.salesRep;
}

delete updateData.salesRep;

    if (updateData.orderValue !== undefined) {
      updateData.grandTotal = updateData.orderValue;
      delete updateData.orderValue;
    }

    // --------------------------------------------------------
    // NOTES COMPATIBILITY
    // --------------------------------------------------------

    if (updateData.notes) {
      if (
        updateData.notes.internal !== undefined &&
        updateData.internalNotes === undefined
      ) {
        updateData.internalNotes = updateData.notes.internal;
      }

      if (
        updateData.notes.customer !== undefined &&
        updateData.customerNotes === undefined
      ) {
        updateData.customerNotes = updateData.notes.customer;
      }

      delete updateData.notes;
    }

    // --------------------------------------------------------
    // PREVENT EMPLOYEE FROM CHANGING SALES OWNER
    // --------------------------------------------------------

    if (role === "employee") {
      delete updateData.salesOwner;
    } else if (updateData.salesOwner !== undefined) {
      // Normalize populated salesOwner object
      if (typeof updateData.salesOwner === "object") {
        updateData.salesOwner =
          updateData.salesOwner?._id ||
          updateData.salesOwner?.id;
      }

      if (
        !mongoose.Types.ObjectId.isValid(
          updateData.salesOwner
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid sales representative ID.",
        });
      }

      updateData.salesOwner = new mongoose.Types.ObjectId(
        updateData.salesOwner
      );
    }

    // --------------------------------------------------------
    // PREVENT ORGANIZATION / TENANT MANIPULATION
    // --------------------------------------------------------

    delete updateData.organization;
    delete updateData.organizationId;
    delete updateData.tenantId;

    // --------------------------------------------------------
    // PREVENT IMMUTABLE FIELD CHANGES
    // --------------------------------------------------------

    delete updateData._id;
    delete updateData.id;
    delete updateData.__v;

    delete updateData.orderNumber;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    // --------------------------------------------------------
    // REMOVE OLD PHYSICAL PRODUCT FIELDS
    // --------------------------------------------------------

    delete updateData.deliveryDate;
    delete updateData.expectedDeliveryDate;
    delete updateData.shippingAddress;
    delete updateData.sameAsBilling;
    delete updateData.shippingCharges;
    delete updateData.deliveryMethod;
    delete updateData.trackingNumber;
    delete updateData.deliveryStatus;

    // --------------------------------------------------------
    // REMOVE OLD PRODUCT / INVENTORY FIELDS
    // --------------------------------------------------------

    delete updateData.products;
    delete updateData.stockQuantity;
    delete updateData.stockStatus;
    delete updateData.warehouse;
    delete updateData.uom;

    // --------------------------------------------------------
    // VALIDATE SOFTWARE ORDER ITEMS
    // --------------------------------------------------------

    if (updateData.items !== undefined) {
      if (!Array.isArray(updateData.items)) {
        return res.status(400).json({
          success: false,
          message: "Order items must be an array.",
        });
      }

      if (updateData.items.length === 0) {
        return res.status(400).json({
          success: false,
          message: "At least one software product is required.",
        });
      }

      updateData.items = updateData.items.map((item) => {
        const normalizedItem = { ...item };

        if (
          normalizedItem.productId &&
          typeof normalizedItem.productId === "object"
        ) {
          normalizedItem.productId =
            normalizedItem.productId._id ||
            normalizedItem.productId.id;
        }

        return normalizedItem;
      });

      await validateOrderItems(
        updateData.items,
        organizationId
      );
    }

    // --------------------------------------------------------
    // VALIDATE STATUS
    // --------------------------------------------------------

    const allowedStatuses = [
      "Draft",
      "Pending",
      "Pending Approval",
      "Approved",
      "Shipped",
      "Delivered",
      "Processing",
      "Awaiting Payment",
      "Completed",
      "Cancelled",
      "On Hold",
      "Unpaid",
      "Partially Paid",
      "Paid",
      "Refunded",
      "Partially Refunded",
    ];

    if (
      updateData.status !== undefined &&
      !allowedStatuses.includes(updateData.status)
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid order status: ${updateData.status}`,
      });
    }

    // --------------------------------------------------------
    // VALIDATE PRIORITY
    // --------------------------------------------------------

    const allowedPriorities = [
      "Low",
      "Medium",
      "High",
      "Urgent",
    ];

    if (
      updateData.priority !== undefined &&
      !allowedPriorities.includes(updateData.priority)
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid priority: ${updateData.priority}`,
      });
    }

    // --------------------------------------------------------
    // VALIDATE PAYMENT STATUS
    // --------------------------------------------------------

    const allowedPaymentStatuses = [
      "Unpaid",
      "Partially Paid",
      "Paid",
      "Refunded",
      "Partially Refunded",
    ];

    if (
      updateData.paymentStatus !== undefined &&
      !allowedPaymentStatuses.includes(
        updateData.paymentStatus
      )
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment status: ${updateData.paymentStatus}`,
      });
    }

    // --------------------------------------------------------
    // VALIDATE PROVISIONING STATUS
    // --------------------------------------------------------

    const allowedProvisioningStatuses = [
      "Pending",
      "Processing",
      "Provisioned",
      "Failed",
    ];

    if (
      updateData.provisioningStatus !== undefined &&
      !allowedProvisioningStatuses.includes(
        updateData.provisioningStatus
      )
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid provisioning status: ${updateData.provisioningStatus}`,
      });
    }

    // --------------------------------------------------------
    // VALIDATE DELIVERY TYPE
    // --------------------------------------------------------

    const allowedDeliveryTypes = [
      "Instant Download",
      "Email",
      "License Key",
      "Domain Activation",
      "Manual Activation",
      "Account Provisioning",
    ];

    if (
      updateData.deliveryType !== undefined &&
      !allowedDeliveryTypes.includes(updateData.deliveryType)
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid delivery type: ${updateData.deliveryType}`,
      });
    }

    // --------------------------------------------------------
    // VALIDATE PAYMENT METHOD
    // --------------------------------------------------------

    const allowedPaymentMethods = [
      "Cash",
      "Card",
      "Credit Card",
      "UPI",
      "Bank Transfer",
      "Cheque",
      "Online",
      "Other",
    ];

    if (
      updateData.paymentMethod !== undefined &&
      !allowedPaymentMethods.includes(updateData.paymentMethod)
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment method: ${updateData.paymentMethod}`,
      });
    }

    // --------------------------------------------------------
    // PREVENT CLIENT FROM MANUALLY CHANGING PROVISIONED DATE
    // --------------------------------------------------------

    delete updateData.provisionedAt;

    // --------------------------------------------------------
    // FIND ORDER WITH EMPLOYEE OWNERSHIP
    // --------------------------------------------------------

    const query = {
      _id: orderId,
      organization: organizationId,
    };

    if (role === "employee") {
      query.salesOwner = userId;
    }

    const existingOrder = await Order.findOne(query);

    if (!existingOrder) {
      logger.warn("Update failed: Order not found", {
        orderId,
        organizationId,
      });

      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    // --------------------------------------------------------
    // HANDLE PROVISIONING DATE
    // --------------------------------------------------------

    if (updateData.provisioningStatus === "Provisioned") {
      updateData.provisionedAt = new Date();
    }

    // --------------------------------------------------------
    // UPDATE ORDER
    // --------------------------------------------------------

    const order = await Order.findOneAndUpdate(
      query,
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate("salesOwner", "name email")
      .populate(
        "items.productId",
        "productName productCode productType version"
      );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    logger.info(`Software order updated successfully: ${orderId}`, {
      organizationId,
    });

    return res.status(200).json({
      success: true,
      data: order,
      message: "Software order updated successfully.",
    });

  } catch (error) {
    logger.error("Error updating software order:", {
      orderId: req.params.id,
      error: error.message,
      stack: error.stack,
    });

    return res.status(
      error.name === "ValidationError" ||
      error.name === "CastError"
        ? 400
        : 500
    ).json({
      success: false,
      message:
        error.message || "Failed to update software order.",
    });
  }
};
// ============================================================
// Delete Order
// ============================================================

// exports.deleteOrder = async (req, res) => {
//   try {
//     const organizationId = getOrganizationId(req);
//     const orderId = req.params.id;

//     if (!organizationId) {
//       return res.status(400).json({
//         success: false,
//         message: "Organization ID is required.",
//       });
//     }

//     if (!mongoose.Types.ObjectId.isValid(orderId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid order ID.",
//       });
//     }

//     const order = await Order.findOneAndDelete({
//       _id: orderId,
//       organization: organizationId,
//     });

//     if (!order) {
//       return res.status(404).json({
//         success: false,
//         message: "Order not found.",
//       });
//     }

//     res.status(200).json({
//       success: true,
//       message: "Order deleted successfully.",
//     });
//   } catch (error) {
//     console.error(
//       "Error deleting software order:",
//       error
//     );

//     res.status(500).json({
//       success: false,
//       message: "Failed to delete order.",
//     });
//   }
// };
exports.deleteOrder = async (req, res) => {
  try {
    const organizationId = getOrganizationId(req);
    const orderId = req.params.id;

    const userId =
      req.user?.id || req.user?._id || req.user?.userId;

    const role = req.user?.role?.toLowerCase();

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organization ID is required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    if (
      !userId ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const query = {
      _id: orderId,
      organization: organizationId,
    };

    // Employee can delete only their own orders
    if (role === "employee") {
      query.salesOwner = userId;
    }

    const order = await Order.findOneAndDelete(query);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order deleted successfully.",
    });

  } catch (error) {
    console.error("Error deleting software order:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete order.",
    });
  }
};
// ============================================================
// Email Customer
// ============================================================

exports.emailCustomer = async (req, res) => {
  try {
    const organizationId = getOrganizationId(req);
    const orderId = req.params.id;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organization ID is required.",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      organization: organizationId,
    }).populate(
      "items.productId",
      "productName productCode productType version"
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (!order.email) {
      return res.status(400).json({
        success: false,
        message:
          "Customer email not found for this order.",
      });
    }

    // --------------------------------------------------------
    // Prepare Purchased Software
    // --------------------------------------------------------

    const productsHtml = order.items
      .map((item) => {
        return `
          <li>
            <strong>${item.productName}</strong>
            ${item.planName
              ? ` - ${item.planName}`
              : ""}
            ${item.billingCycle
              ? ` (${item.billingCycle})`
              : ""}
            - ₹${item.lineTotal.toLocaleString()}
          </li>
        `;
      })
      .join("");

    // --------------------------------------------------------
    // Email
    // --------------------------------------------------------

    const emailHtml = `
      <h3>
        Software Order Update:
        ${order.orderNumber}
      </h3>

      <p>
        Dear
        ${order.contactPerson || order.customerName},
      </p>

      <p>
        This is an update regarding your
        software order
        <strong>${order.orderNumber}</strong>.
      </p>

      <p>
        <strong>Status:</strong>
        ${order.status}
      </p>

      <p>
        <strong>Payment Status:</strong>
        ${order.paymentStatus}
      </p>

      <p>
        <strong>Provisioning Status:</strong>
        ${order.provisioningStatus}
      </p>

      <p>
        <strong>Order Value:</strong>
        ₹${order.grandTotal.toLocaleString()}
      </p>

      <h4>
        Purchased Software
      </h4>

      <ul>
        ${productsHtml}
      </ul>

      ${
        order.deliveryType
          ? `
            <p>
              <strong>Delivery Type:</strong>
              ${order.deliveryType}
            </p>
          `
          : ""
      }

      ${
        order.customerNotes
          ? `
            <p>
              <strong>Notes:</strong>
              ${order.customerNotes}
            </p>
          `
          : ""
      }

      <br />

      <p>
        Thank you for your business!
      </p>
    `;

    await sendEmailNotification(
      order.email,
      `Update on Software Order: ${order.orderNumber}`,
      emailHtml
    );

    res.status(200).json({
      success: true,
      message:
        "Software order email sent successfully to " +
        order.email,
    });
  } catch (error) {
    console.error(
      "Error sending software order email:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Failed to send email.",
    });
  }
};