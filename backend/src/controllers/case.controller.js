const Case = require('../models/Case.model');
const mongoose = require('mongoose');
const { cloudinary, uploadBufferToCloudinary } = require("../config/cloudinary");
const VALID_CASE_STATUSES = [
  "Open",
  "Assigned",
  "In Progress",
  "Waiting For Customer",
  "Resolved",
  "Closed",
  "Escalated",
];

const sanitizeCasePayload = (rawBody = {}) => {
  const caseData = { ...rawBody };

  // Avoid Mongoose CastError on empty strings for optional ObjectId / Date fields
  if (!caseData.product || String(caseData.product).trim() === "") {
    delete caseData.product;
  }
  if (!caseData.dueDate || String(caseData.dueDate).trim() === "") {
    delete caseData.dueDate;
  }
  if (!caseData.resolutionDate || String(caseData.resolutionDate).trim() === "") {
    delete caseData.resolutionDate;
  }

  return caseData;
};


exports.createCase = async (req, res) => {
  try {
    const tenantId = req.organization._id;
    const caseData = sanitizeCasePayload(req.body);

    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    // Employee automatically gets assigned to their own case
    if (role === "employee") {
      caseData.assignedRep = userId;
    }

    // Generate case number
    if (!caseData.caseNumber) {
      const count = await Case.countDocuments({
        organization: tenantId,
      });

      caseData.caseNumber = `CASE-${new Date().getFullYear()}-${(count + 1)
        .toString()
        .padStart(4, "0")}`;
    }

    if (!caseData.type) {
      caseData.type = caseData.caseType || "Support Request";
    }

    // Validate customer
    if (
      !caseData.customer ||
      !mongoose.Types.ObjectId.isValid(caseData.customer)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid customer account is required.",
      });
    }

    // Validate product
    if (
      caseData.product &&
      !mongoose.Types.ObjectId.isValid(caseData.product)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID format.",
      });
    }

    // Validate assigned representative
    if (
      caseData.assignedRep &&
      !mongoose.Types.ObjectId.isValid(caseData.assignedRep)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid assigned representative ID.",
      });
    }

    // Normalize priority
    if (caseData.priority) {
      const p = String(caseData.priority).toLowerCase();

      caseData.priority =
        p === "critical" ? "Critical" :
        p === "high" ? "High" :
        p === "low" ? "Low" : "Medium";
    }

    // Normalize status
    if (caseData.status) {
      const s = String(caseData.status)
        .trim()
        .toLowerCase()
        .replace(/-/g, " ");

      const matched = VALID_CASE_STATUSES.find(
        (valid) => valid.toLowerCase() === s
      );

      caseData.status = matched || "Open";
    }

    // Parse comments
    const comments =
      typeof req.body.comments === "string"
        ? JSON.parse(req.body.comments)
        : req.body.comments || [];

    // Parse timeline
    const timeline =
      typeof req.body.timeline === "string"
        ? JSON.parse(req.body.timeline)
        : req.body.timeline || [];

    // Create case
    const newCase = new Case({
      ...caseData,
      comments,
      timeline,
      organization: tenantId,
    });

    const savedCase = await newCase.save();

    return res.status(201).json({
      success: true,
      data: savedCase,
      message: "Case created successfully",
    });

  } catch (error) {
    console.error("Create Case Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A case with this number already exists.",
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError" ||
      error instanceof SyntaxError
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create case",
    });
  }
};


// exports.getCases = async (req, res) => {
//   try {
//     const tenantId = req.organization._id;
//     const cases = await Case.find({ organization: tenantId }).populate("customer","accountName").populate("product","productName").sort({ createdAt: -1 });
//     console.log(`Fetched ${cases.length} cases for tenant ${tenantId}`);
//     res.status(200).json({ success: true, data: cases });
//   } catch (error) {
//     console.error("Get Cases Error:", error);
//     res.status(500).json({ success: false, message: "Failed to fetch cases" });
//   }
// };


exports.getCases = async (req, res) => {
  try {
    const tenantId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    const query = { organization: tenantId };

    if (role === "employee") {
      query.assignedRep = userId;
    }

    const cases = await Case.find(query)
      .populate("customer", "accountName")
      .populate("product", "productName").populate("assignedRep", "_id name email")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: cases });
  } catch (error) {
    console.error("Get Cases Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch cases",
    });
  }
};
// exports.getCaseById = async (req, res) => {
//   try {
//     const tenantId = req.organization._id;
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ success: false, message: "Invalid case ID format" });
//     }
//     const caseItem = await Case.findOne({ _id: req.params.id, organization: tenantId });
//     if (!caseItem) {
//       return res.status(404).json({ success: false, message: "Case not found" });
//     }
//     res.status(200).json({ success: true, data: caseItem });
//   } catch (error) {
//     console.error("Get Case By Id Error:", error);
//     res.status(500).json({ success: false, message: "Server error" });
//   }
// };



exports.getCaseById = async (req, res) => {
  try {
    const tenantId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid case ID format",
      });
    }

    const query = {
      _id: req.params.id,
      organization: tenantId,
    };

    if (role === "employee") {
      query.assignedRep = userId;
    }

    const caseItem = await Case.findOne(query)
      .populate("customer", "accountName")
      .populate("product", "productName")
      .populate("assignedRep", "name email");

    if (!caseItem) {
      return res.status(404).json({
        success: false,
        message: "Case not found",
      });
    }

    res.status(200).json({
      success: true,
      data: caseItem,
    });
  } catch (error) {
    console.error("Get Case By Id Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const parseJsonFields = (data, fields = []) => {
  fields.forEach((field) => {
    if (typeof data[field] === "string") {
      try {
        data[field] = JSON.parse(data[field]);
      } catch (error) {
        throw new Error(`Invalid JSON format for ${field}`);
      }
    }
  });

  return data;
};
const normalizeCaseStatus = (status) => {
  const s = String(status)
    .trim()
    .toLowerCase()
    .replace(/-/g, " ");

  return (
    VALID_CASE_STATUSES.find(
      (valid) => valid.toLowerCase() === s
    ) || "Open"
  );
};

const normalizePriority = (priority) => {
  const p = String(priority).trim().toLowerCase();

  return p === "critical"
    ? "Critical"
    : p === "high"
    ? "High"
    : p === "low"
    ? "Low"
    : "Medium";
};exports.updateCase = async (req, res) => {
  try {
    const tenantId = req.organization._id;
const userId = req.user.id || req.user._id || req.user.userId;
const role = req.user.role?.toLowerCase();
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid case ID format",
      });
    }

    // Fetch existing case first
    // const caseDoc = await Case.findOne({
    //   _id: req.params.id,
    //   organization: tenantId,
    // });
    const query = {
  _id: req.params.id,
  organization: tenantId,
};

if (role === "employee") {
  query.assignedRep = userId;
}

const caseDoc = await Case.findOne(query);

    if (!caseDoc) {
      return res.status(404).json({
        success: false,
        message: "Case not found",
      });
    }

    let updateData = sanitizeCasePayload(req.body);
    if (role === "employee") {
  delete updateData.assignedRep;
}

    updateData = parseJsonFields(updateData, [
      "timeline",
      "comments",
      "attachments",
    ]);

    // Validate product
    if (
      updateData.product &&
      !mongoose.Types.ObjectId.isValid(updateData.product)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID format.",
      });
    }

    // Normalize status and priority only when provided
    if (updateData.status !== undefined) {
      updateData.status = normalizeCaseStatus(updateData.status);
    }

    if (updateData.priority !== undefined) {
      updateData.priority = normalizePriority(updateData.priority);
    }

    // Upload new attachments
    const uploadedAttachments = [];

    for (const file of req.files || []) {
      const result = await uploadBufferToCloudinary(file.buffer, {
        folder: "cases/attachments",
        resource_type: "auto",
      });

      if (result?.secure_url) {
        uploadedAttachments.push(result.secure_url);
      }
    }

    // Preserve existing attachments if none were supplied
    if (
      updateData.attachments !== undefined ||
      uploadedAttachments.length > 0
    ) {
      const existingAttachments = Array.isArray(updateData.attachments)
        ? updateData.attachments
        : caseDoc.attachments || [];

      updateData.attachments = [
        ...existingAttachments,
        ...uploadedAttachments,
      ];
    }

    // Handle resolution date
    if (updateData.status === "Resolved" && !caseDoc.resolutionDate) {
      updateData.resolutionDate = new Date();
    }

    if (
      updateData.status !== undefined &&
      updateData.status !== "Resolved"
    ) {
      updateData.resolutionDate = null;
    }

    // Apply updates
    Object.assign(caseDoc, updateData);

    const updatedCase = await caseDoc.save();

    res.status(200).json({
      success: true,
      data: updatedCase,
      message: "Case updated successfully",
    });
  } catch (error) {
    console.error("Update Case Error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError" ||
      error instanceof SyntaxError
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update case",
    });
  }
};

// exports.deleteCase = async (req, res) => {
//   try {
//     const tenantId = req.organization._id;
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ success: false, message: "Invalid case ID format" });
//     }
//     const deletedCase = await Case.findOneAndDelete({ _id: req.params.id, organization: tenantId });
//     if (!deletedCase) {
//       return res.status(404).json({ success: false, message: "Case not found" });
//     }
//     res.status(200).json({ success: true, message: "Case deleted successfully" });
//   } catch (error) {
//     console.error("Delete Case Error:", error);
//     res.status(500).json({ success: false, message: "Failed to delete case" });
//   }
// };

exports.deleteCase = async (req, res) => {
  try {
    const tenantId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid case ID format",
      });
    }

    const query = {
      _id: req.params.id,
      organization: tenantId,
    };

    if (role === "employee") {
      query.assignedRep = userId;
    }

    const deletedCase = await Case.findOneAndDelete(query);

    if (!deletedCase) {
      return res.status(404).json({
        success: false,
        message: "Case not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Case deleted successfully",
    });
  } catch (error) {
    console.error("Delete Case Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete case",
    });
  }
};