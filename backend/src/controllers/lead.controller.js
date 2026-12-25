const LeadModel = require("../models/lead.model");

const Account = require("../models/Account.model.js")
const Contact = require("../models/Contact.model.js")
const logger = require("../common/libs/logger");


const createLead = async (req, res) => {
  const organizationId = req.organization._id;
  try {
    const {
      organization = organizationId,
      leadOwner,
      leadSource,
      customLeadSource,
      industry,
      customIndustry,
      leadStatus,
      priority,
      firstName,
      lastName,
      email,
      gender,
      countryCode,
      customCountryCode,
      phoneNumber,
      companyName,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      customCountry,
      description,
    } = req.body;

    const mongoose = require("mongoose");
   const userId = req.user.id || req.user._id || req.user.userId;
const role = req.user.role?.toLowerCase();

const resolvedOwner =
  role === "employee"
    ? userId
    : leadOwner && mongoose.Types.ObjectId.isValid(leadOwner)
      ? leadOwner
      : userId;

    // Check required fields
    if (
      !firstName ||
      !email ||
      !phoneNumber ||
      !companyName
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields (firstName, email, phoneNumber, companyName)",
      });
    }

    // Duplicate email check
    const existingLead = await LeadModel.findOne({
      organization: organizationId,
      email,
    });

    if (existingLead) {
      return res.status(409).json({
        success: false,
        message: "Lead already exists with this email",
      });
    }

    const validIndustries = ["IT", "Healthcare", "Education", "Finance", "Manufacturing", "Retail", "Real Estate", "Telecom", "Construction", "Other"];
    const resolvedIndustry = validIndustries.includes(industry) ? industry : "IT";

    const lead = await LeadModel.create({
      organization: organizationId,
      leadOwner: resolvedOwner,
      leadSource: leadSource || "Website",
      customLeadSource,
      industry: resolvedIndustry,
      customIndustry,
      leadStatus: leadStatus || "New",
      priority: priority || "Medium",
      firstName,
      lastName,
      email,
      gender,
      countryCode,
      customCountryCode,
      phoneNumber,
      companyName,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      customCountry,
      description,
    });

    return res.status(201).json({
      success: true,
      message: "Lead created successfully",
      data: lead,
    });
  } catch (error) {
    console.error("Create Lead Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};


// const getAllLeads = async (req, res) => {
//   const organizationId = req.organization._id;
//   try {
//     const leads = await LeadModel.find({ organization: organizationId }).populate("leadOwner", "name email");

//     return res.status(200).json({
//       success: true,
//       message: "Leads retrieved successfully",
//       data: leads,
//     });
//   } catch (error) {
//     console.error("Get Leads Error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };

const getAllLeads = async (req, res) => {
  try {
    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    const query = {
      organization: organizationId,
    };

    if (role === "employee") {
      query.leadOwner = userId;
    }

    const leads = await LeadModel.find(query)
      .populate("leadOwner", "name email");

    return res.status(200).json({
      success: true,
      message: "Leads retrieved successfully",
      data: leads,
    });
  } catch (error) {
    console.error("Get Leads Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// const updateLead = async (req, res) => {
//   try {
//     const { leadId } = req.params;
//     const organizationId = req.organization._id;

//     logger.info(`Updating lead with ID: ${leadId}`);
//     logger.info(`Organization ID: ${organizationId}`);

//     // Check lead belongs to this organization
//     const lead = await LeadModel.findOne({
//       _id: leadId,
//       organizationId,
//     });

//     if (!lead) {
//       return res.status(404).json({
//         success: false,
//         message: "Lead not found",
//       });
//     }

//     // Duplicate email check
//     if (req.body.email) {
//       const existingLead = await LeadModel.findOne({
//         email: req.body.email,
//         organizationId,
//         _id: { $ne: leadId },
//       });

//       if (existingLead) {
//         return res.status(409).json({
//           success: false,
//           message: "Lead already exists with this email",
//         });
//       }
//     }

//     // Only allow these fields to be updated
//     const allowedFields = [
//       "leadOwner",
//       "leadSource",
//       "customLeadSource",
//       "industry",
//       "customIndustry",
//       "leadStatus",
//       "priority",

//       "firstName",
//       "lastName",
//       "email",
//       "gender",
//       "countryCode",
//       "customCountryCode",
//       "phoneNumber",

//       "companyName",
//       "addressLine1",
//       "addressLine2",
//       "city",
//       "state",
//       "postalCode",
//       "country",
//       "customCountry",

//       "description",
//     ];

//     const updateData = {};

//     allowedFields.forEach((field) => {
//       if (req.body[field] !== undefined) {
//         updateData[field] = req.body[field];
//       }
//     });

//     const updatedLead = await LeadModel.findOneAndUpdate(
//       {
//         _id: leadId,
//         organizationId,
//       },
//       {
//         $set: updateData,
//       },
//       {
//         new: true,
//         runValidators: true,
//       }
//     );

//     return res.status(200).json({
//       success: true,
//       message: "Lead updated successfully",
//       data: updatedLead,
//     });

//   } catch (error) {
//     console.error("Update Lead Error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };


const updateLead = async (req, res) => {
  try {
    const { leadId } = req.params;

    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    const query = {
      _id: leadId,
      organization: organizationId,
    };

    if (role === "employee") {
      query.leadOwner = userId;
    }

    const lead = await LeadModel.findOne(query);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    if (req.body.email) {
      const existingLead = await LeadModel.findOne({
        email: req.body.email,
        organization: organizationId,
        _id: { $ne: leadId },
      });

      if (existingLead) {
        return res.status(409).json({
          success: false,
          message: "Lead already exists with this email",
        });
      }
    }

    const allowedFields = [
      "leadOwner",
      "leadSource",
      "customLeadSource",
      "industry",
      "customIndustry",
      "leadStatus",
      "priority",
      "firstName",
      "lastName",
      "email",
      "gender",
      "countryCode",
      "customCountryCode",
      "phoneNumber",
      "companyName",
      "addressLine1",
      "addressLine2",
      "city",
      "state",
      "postalCode",
      "country",
      "customCountry",
      "description",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    // Employee cannot change lead ownership
    if (role === "employee") {
      delete updateData.leadOwner;
    }

    const updatedLead = await LeadModel.findOneAndUpdate(
      query,
      { $set: updateData },
      { new: true, runValidators: true }
    ).populate("leadOwner", "name email");

    return res.status(200).json({
      success: true,
      message: "Lead updated successfully",
      data: updatedLead,
    });

  } catch (error) {
    console.error("Update Lead Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};
// const convertLeadToCustomer = async (req, res) => {
//   try {
//     const { leadId } = req.params;
    
//     // Adapt to your authentication / tenant context
//     const tenantId = req.organization?._id || req.tenantId || req.user?.organization;

//     // 1. Find the lead
//     const lead = await Lead.findOne({ _id: leadId });
//     if (!lead) {
//       return res.status(404).json({ success: false, message: "Lead not found" });
//     }

//     if (lead.leadStatus === "Won") {
//       return res.status(400).json({ success: false, message: "Lead is already converted." });
//     }

//     // ----------------------------------------------------
//     // SAFE ENUM MAPPINGS (Prevent Validation Errors)
//     // ----------------------------------------------------
    
//     // Map industry (IT -> Technology)
//     const validIndustries = ["Technology", "Finance", "Healthcare", "Education", "Manufacturing", "Retail", "Other"];
//     let mappedIndustry = "Other";
//     if (lead.industry) {
//       if (validIndustries.includes(lead.industry)) {
//         mappedIndustry = lead.industry;
//       } else if (lead.industry.toUpperCase() === "IT") {
//         mappedIndustry = "Technology";
//       }
//     }

//     // Validate Country Code Enum
//     const validCountryCodes = ["+91", "+1", "+44", "+61", "+971", "+65", "+49", "+33"];
//     const mappedCountryCode = validCountryCodes.includes(lead.countryCode) ? lead.countryCode : "+91";

//     // Map Lead Source Enum
//     const validSources = ["Website", "Referral", "Cold Call", "Social Media", "Email Campaign", "Event", "Other"];
//     const mappedSource = validSources.includes(lead.source || lead.leadSource) ? (lead.source || lead.leadSource) : "Other";

//     // 2. Create an Account from the Lead's company info
//     const newAccount = new Account({
//       organization: tenantId,
//       accountOwner: lead.leadOwner,
//       accountName: lead.companyName || `${lead.firstName} ${lead.lastName}`,
//       accountType: "Business",
//       industry: mappedIndustry,
//       primaryContact: {
//         firstName: lead.firstName || "Unknown",
//         lastName: lead.lastName || "Unknown",
//         email: lead.email || "no-email@example.com",
//         phone: {
//           countryCode: mappedCountryCode,
//           number: lead.phoneNumber || "0000000000"
//         }
//       },
//       // Safely default required billing fields to pass validation
//       billingAddress: {
//         addressLine1: lead.address || "Not Provided",
//         city: lead.city || "Unknown",
//         state: lead.state || "Unknown",
//         postalCode: lead.postalCode || "000000",
//         country: "Other" // Safe fallback from your Enum
//       }
//     });
    
//     await newAccount.save();

//     // 3. Create a Contact from the Lead's personal info
//     const newContact = new Contact({
//       organization: tenantId,
//       assignedRep: lead.leadOwner,
//       firstName: lead.firstName || "Unknown",
//       lastName: lead.lastName || "Unknown",
//       email: lead.email || "no-email@example.com",
//       phone: {
//          countryCode: mappedCountryCode,
//          number: lead.phoneNumber || "0000000000"
//       },
//       leadSource: mappedSource,
//       status: "Customer"
//     });
    
//     await newContact.save();

//     // 4. Update the Lead status to "Won" / Converted
//     lead.leadStatus = "Won";
//     await lead.save();

//     return res.status(200).json({
//       success: true,
//       message: "Lead successfully converted to Customer",
//       data: {
//         account: newAccount,
//         contact: newContact,
//         lead
//       }
//     });

//   } catch (error) {
//     console.error("Error converting lead:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to convert lead to customer",
//       error: error.message
//     });
//   }
// };



// const deleteLead = async (req, res) => {
//   try {
//     const { leadId } = req.params;
//     const organizationId = req.organization._id;

//     const lead = await LeadModel.findOne({
//       _id: leadId,
//       organizationId,
//     });

//     if (!lead) {
//       return res.status(404).json({
//         success: false,
//         message: "Lead not found",
//       });
//     }

//     await LeadModel.findByIdAndDelete(leadId);

//     return res.status(200).json({
//       success: true,
//       message: "Lead deleted successfully",
//     });
//   } catch (error) {
//     console.error("Delete Lead Error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };

const convertLeadToCustomer = async (req, res) => {
  try {
    const { leadId } = req.params;

    const organizationId = req.organization?._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    // Find lead only inside the current organization
    const query = {
      _id: leadId,
      organization: organizationId,
    };

    // Employee can access only their own leads
    if (role === "employee") {
      query.leadOwner = userId;
    }

    const lead = await Lead.findOne(query);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    if (lead.leadStatus === "Won") {
      return res.status(400).json({
        success: false,
        message: "Lead is already converted.",
      });
    }

    // Industry mapping
    const validIndustries = [
      "Technology", "Finance", "Healthcare", "Education",
      "Manufacturing", "Retail", "Other",
    ];

    let mappedIndustry = "Other";

    if (lead.industry) {
      if (validIndustries.includes(lead.industry)) {
        mappedIndustry = lead.industry;
      } else if (lead.industry.toUpperCase() === "IT") {
        mappedIndustry = "Technology";
      }
    }

    // Country code mapping
    const validCountryCodes = [
      "+91", "+1", "+44", "+61", "+971", "+65", "+49", "+33",
    ];

    const mappedCountryCode = validCountryCodes.includes(lead.countryCode)
      ? lead.countryCode
      : "+91";

    // Lead source mapping
    const validSources = [
      "Website", "Referral", "Cold Call", "Social Media",
      "Email Campaign", "Event", "Other",
    ];

    const source = lead.source || lead.leadSource;

    const mappedSource = validSources.includes(source)
      ? source
      : "Other";

    // Create Account
    const newAccount = new Account({
      organization: organizationId,
      accountOwner: lead.leadOwner,
      accountName: lead.companyName || `${lead.firstName} ${lead.lastName}`,
      accountType: "Business",
      industry: mappedIndustry,
      primaryContact: {
        firstName: lead.firstName || "Unknown",
        lastName: lead.lastName || "Unknown",
        email: lead.email || "no-email@example.com",
        phone: {
          countryCode: mappedCountryCode,
          number: lead.phoneNumber || "0000000000",
        },
      },
      billingAddress: {
        addressLine1: lead.address || "Not Provided",
        city: lead.city || "Unknown",
        state: lead.state || "Unknown",
        postalCode: lead.postalCode || "000000",
        country: "Other",
      },
    });

    await newAccount.save();

    // Create Contact
    const newContact = new Contact({
      organization: organizationId,
      assignedRep: lead.leadOwner,
      firstName: lead.firstName || "Unknown",
      lastName: lead.lastName || "Unknown",
      email: lead.email || "no-email@example.com",
      phone: {
        countryCode: mappedCountryCode,
        number: lead.phoneNumber || "0000000000",
      },
      leadSource: mappedSource,
      status: "Customer",
    });

    await newContact.save();

    // Update Lead
    lead.leadStatus = "Won";
    await lead.save();

    return res.status(200).json({
      success: true,
      message: "Lead successfully converted to Customer",
      data: {
        account: newAccount,
        contact: newContact,
        lead,
      },
    });

  } catch (error) {
    console.error("Error converting lead:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to convert lead to customer",
      error: error.message,
    });
  }
};

const deleteLead = async (req, res) => {
  try {
    const { leadId } = req.params;
    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    const query = {
      _id: leadId,
      organization: organizationId,
    };

    if (role === "employee") {
      query.leadOwner = userId;
    }

    const deletedLead = await LeadModel.findOneAndDelete(query);

    if (!deletedLead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Lead deleted successfully",
    });
  } catch (error) {
    console.error("Delete Lead Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};
// const bulkDeleteLeads = async (req, res) => {
//   try {
//     const { leadIds } = req.body;
//     const organizationId = req.organization._id;

//     if (!Array.isArray(leadIds) || leadIds.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: "leadIds array is required",
//       });
//     }

//     const result = await LeadModel.deleteMany({
//       _id: { $in: leadIds },
//       organizationId,
//     });

//     return res.status(200).json({
//       success: true,
//       message: `${result.deletedCount} leads deleted successfully`,
//       deletedCount: result.deletedCount,
//     });
//   } catch (error) {
//     console.error("Bulk Delete Leads Error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };

const bulkDeleteLeads = async (req, res) => {
  try {
    const { leadIds } = req.body;

    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "leadIds array is required",
      });
    }

    const query = {
      _id: { $in: leadIds },
      organization: organizationId,
    };

    // Employee can delete only their own leads
    if (role === "employee") {
      query.leadOwner = userId;
    }

    const result = await LeadModel.deleteMany(query);

    return res.status(200).json({
      success: true,
      message: `${result.deletedCount} leads deleted successfully`,
      deletedCount: result.deletedCount,
    });

  } catch (error) {
    console.error("Bulk Delete Leads Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};
module.exports = {
  createLead,
  getAllLeads,
  updateLead,
  deleteLead,
  bulkDeleteLeads,
  convertLeadToCustomer
};