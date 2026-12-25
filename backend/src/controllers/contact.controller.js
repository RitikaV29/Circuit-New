const ContactModel = require("../models/Contact.model");
const logger = require("../common/libs/logger");


// const createContact = async (req, res) => {
//   try {
//     const organizationId = req.organization._id;
//    console.log("Create Contact Request:", { organizationId, body: req.body });
//     const {
//       assignedRep,
//       firstName,
//       lastName,
//       gender,
//       dob,
//       email,
//       altEmail,
//       phone,
//       altPhoneNumber,
//       account,
//       department,
//       designation,
//       leadSource,
//       status,
//       address,
//     } = req.body;

//     let resolvedFirstName = firstName;
//     let resolvedLastName = lastName;
//     if (!resolvedFirstName && req.body.name) {
//       const parts = req.body.name.trim().split(" ");
//       resolvedFirstName = parts[0] || "Contact";
//       resolvedLastName = parts.slice(1).join(" ") || "Person";
//     }
//     if (!resolvedFirstName) resolvedFirstName = "Contact";
//     if (!resolvedLastName) resolvedLastName = "Person";

//     const resolvedRep = assignedRep || req.user?.userId || req.user?._id;

//     const rawPhoneNum = typeof phone === 'object' && phone !== null ? phone.number : (phone || req.body.phoneNumber || "9999999999");
//     const rawCountryCode = (typeof phone === 'object' && phone?.countryCode) ? phone.countryCode : "+91";

//     const formattedPhone = {
//       countryCode: rawCountryCode,
//       number: rawPhoneNum,
//     };

//     const contact = await ContactModel.create({
//       organization: organizationId,

//       assignedRep: resolvedRep,

//       firstName: resolvedFirstName,
//       lastName: resolvedLastName,
//       gender:
//         gender && gender !== "-Select-"
//           ? gender
//           : undefined,
//       dob,

//       email,
//       altEmail,

//       phone: formattedPhone,
//       altPhoneNumber,

//       company :account,
//       department,
//       designation,

//       leadSource: leadSource && leadSource !== "-Select Source-"
//     ? leadSource
//     : undefined,
//       status,

//      address: {
//   ...address,
//   country:
//     address?.country &&
//     address.country !== "-Select-"
//       ? address.country
//       : undefined,
// },
//     });

//     return res.status(201).json({
//       success: true,
//       message: "Contact created successfully",
//       data: contact,
//     });
//   } catch (error) {
//     console.error("Create Contact Error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Server error while creating contact",
//       error: error.message,
//     });
//   }
// };


// const getAllContacts = async (req, res) => {
//   try {
//     const organizationId = req.organization._id;

//     const contacts = await ContactModel.find({
//       organization: organizationId,
//     })
//       .populate("assignedRep", "name email")
     

//     return res.status(200).json({
//       success: true,
//       count: contacts.length,
//       data: contacts,
//     });
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: error.message,
//     });
//   }
// };

const createContact = async (req, res) => {
  try {
    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id || req.user.userId;
    const role = req.user.role?.toLowerCase();

    const {
      assignedRep,
      firstName,
      lastName,
      gender,
      dob,
      email,
      altEmail,
      phone,
      altPhoneNumber,
      account,
      department,
      designation,
      leadSource,
      status,
      address,
    } = req.body;

    // Employee always gets assigned to themselves
    const resolvedRep =
      role === "employee" ? userId : assignedRep || userId;

    if (!resolvedRep) {
      return res.status(400).json({
        success: false,
        message: "Assigned representative is required",
      });
    }

    let resolvedFirstName = firstName;
    let resolvedLastName = lastName;

    if (!resolvedFirstName && req.body.name) {
      const parts = req.body.name.trim().split(" ");
      resolvedFirstName = parts[0] || "Contact";
      resolvedLastName = parts.slice(1).join(" ") || "Person";
    }

    if (!resolvedFirstName) resolvedFirstName = "Contact";
    if (!resolvedLastName) resolvedLastName = "Person";

    const rawPhoneNum =
      typeof phone === "object" && phone !== null
        ? phone.number
        : phone || req.body.phoneNumber || "9999999999";

    const rawCountryCode =
      typeof phone === "object" && phone?.countryCode
        ? phone.countryCode
        : "+91";

    const formattedPhone = {
      countryCode: rawCountryCode,
      number: rawPhoneNum,
    };

    const contact = await ContactModel.create({
      organization: organizationId,
      assignedRep: resolvedRep,

      firstName: resolvedFirstName,
      lastName: resolvedLastName,
      gender:
        gender && gender !== "-Select-" ? gender : undefined,
      dob,

      email,
      altEmail,

      phone: formattedPhone,
      altPhoneNumber,

      company: account,
      department,
      designation,

      leadSource:
        leadSource && leadSource !== "-Select Source-"
          ? leadSource
          : undefined,

      status,

      address: {
        ...address,
        country:
          address?.country && address.country !== "-Select-"
            ? address.country
            : undefined,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Contact created successfully",
      data: contact,
    });

  } catch (error) {
    console.error("Create Contact Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while creating contact",
      error: error.message,
    });
  }
};
const getAllContacts = async (req, res) => {
  try {
    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id;
    const role = req.user.role?.toLowerCase();

    const query = {
      organization: organizationId,
    };

    // Employee can see only assigned contacts
    if (role === "employee") {
      query.assignedRep = userId;
    }

    const contacts = await ContactModel.find(query)
      .populate("assignedRep", "name email");

    return res.status(200).json({
      success: true,
      count: contacts.length,
      data: contacts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// const updateContact = async (req, res) => {
//   try {
//     const organizationId = req.organization._id;
//     const { id } = req.params;
//     logger.info(`Updating contact with ID: ${id}`);
//     logger.info(`Organization ID: ${organizationId}`);

//     const contact = await ContactModel.findOne({
//       _id: id,
//       organization: organizationId,
//     });

//     logger.info(`Found contact: ${contact ? 'Yes' : 'No'}`);

//     if (!contact) {
//       return res.status(404).json({
//         success: false,
//         message: "Contact not found",
//       });
//     }

//     // Map and sanitize frontend fields to prevent validation errors
//     if (req.body.account) {
//       req.body.company = req.body.account;
//       delete req.body.account;
//     }
//     if (req.body.gender === "-Select-") req.body.gender = undefined;
//     if (req.body.leadSource === "-Select Source-") req.body.leadSource = undefined;
//     if (req.body.address && req.body.address.country === "-Select-") {
//       req.body.address.country = undefined;
//     }
//     if (req.body.phone) {
//       req.body.phone = {
//         countryCode: req.body.phone.countryCode || "+91",
//         number: req.body.phone.number,
//       };
//     }

//     const updatedContact = await ContactModel.findByIdAndUpdate(
//       id,
//       req.body,
//       {
//         returnDocument: 'after',
//         runValidators: true,
//       }
//     );

//     logger.info(`Updated contact: ${updatedContact ? 'Yes' : 'No'}`);

//     return res.status(200).json({
//       success: true,
//       message: "Contact updated successfully",
//       data: updatedContact,
//     });
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: error.message,
//     });
//   }
// };
const updateContact = async (req, res) => {
  try {
    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id;
    const role = req.user.role?.toLowerCase();
    const { id } = req.params;

    logger.info(`Updating contact with ID: ${id}`);

    const query = {
      _id: id,
      organization: organizationId,
    };

    if (role === "employee") {
      query.assignedRep = userId;
    }

    const contact = await ContactModel.findOne(query);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    // Employee cannot change assignedRep
    if (role === "employee") {
      delete req.body.assignedRep;
    }

    if (req.body.account) {
      req.body.company = req.body.account;
      delete req.body.account;
    }

    if (req.body.gender === "-Select-") {
      req.body.gender = undefined;
    }

    if (req.body.leadSource === "-Select Source-") {
      req.body.leadSource = undefined;
    }

    if (req.body.address?.country === "-Select-") {
      req.body.address.country = undefined;
    }

    if (req.body.phone) {
      req.body.phone = {
        countryCode: req.body.phone.countryCode || "+91",
        number: req.body.phone.number,
      };
    }

    const updatedContact = await ContactModel.findOneAndUpdate(
      query,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    ).populate("assignedRep", "name email");

    return res.status(200).json({
      success: true,
      message: "Contact updated successfully",
      data: updatedContact,
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// const deleteContact = async (req, res) => {
//   try {
//     const organizationId = req.organization._id;
//     const { id } = req.params;

//     const deletedContact = await ContactModel.findOneAndDelete({
//       _id: id,
//       organization: organizationId,
//     });

//     if (!deletedContact) {
//       return res.status(404).json({
//         success: false,
//         message: "Contact not found",
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "Contact deleted successfully",
//       data: deletedContact,
//     });
//   } catch (error) {
//     console.error("Delete Contact Error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Server error while deleting contact",
//       error: error.message,
//     });
//   }
// };
const deleteContact = async (req, res) => {
  try {
    const organizationId = req.organization._id;
    const userId = req.user.id || req.user._id;
    const role = req.user.role?.toLowerCase();
    const { id } = req.params;

    const query = {
      _id: id,
      organization: organizationId,
    };

    if (role === "employee") {
      query.assignedRep = userId;
    }

    const deletedContact = await ContactModel.findOneAndDelete(query);

    if (!deletedContact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Contact deleted successfully",
      data: deletedContact,
    });

  } catch (error) {
    console.error("Delete Contact Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting contact",
      error: error.message,
    });
  }
};
module.exports = {
  createContact,
  getAllContacts,
  updateContact,
  deleteContact,
};
