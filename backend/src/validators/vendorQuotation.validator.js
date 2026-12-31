
const { body, query, validationResult } = require("express-validator");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: errors.array(),
    });
  }

  next();
};

const quotationStatuses = [
  "draft",
  "sent",
  "accepted",
  "rejected",
  "expired",
  "converted",
];

// Create quotation
const validateQuotationCreate = [
  body("customerName")
    .trim()
    .notEmpty()
    .withMessage("Customer name is required."),

  body("customerEmail")
    .optional({ values: "falsy" })
    .isEmail()
    .withMessage("Please enter a valid email."),

  body("customerPhone")
    .optional({ values: "falsy" })
    .isString(),

      body("enquiry")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid enquiry ID."),

  body("customer")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid customer ID."),

  body("package")
    .notEmpty()
    .withMessage("Package is required.")
    .isMongoId()
    .withMessage("Invalid package ID."),

  body("travelDate")
    .notEmpty()
    .withMessage("Travel date is required.")
    .isISO8601()
    .withMessage("Invalid travel date."),

  body("travelers")
    .isInt({ min: 1 })
    .withMessage("At least one traveller is required."),

  body("validUntil")
    .notEmpty()
    .withMessage("Validity date is required.")
    .isISO8601()
    .withMessage("Invalid validity date."),

  body("additionalCharges").optional().isObject(),

  body("additionalCharges.hotel").optional().isFloat({ min: 0 }),
  body("additionalCharges.transport").optional().isFloat({ min: 0 }),
  body("additionalCharges.food").optional().isFloat({ min: 0 }),
  body("additionalCharges.sightseeing").optional().isFloat({ min: 0 }),

  body("discountPercentage")
    .optional()
    .isFloat({ min: 0, max: 100 }),

  body("taxPercentage")
    .optional()
    .isFloat({ min: 0, max: 100 }),

  handleValidation,
];

// Update quotation
const validateQuotationUpdate = [
  body().isObject().withMessage("Request body must be an object."),

  body().custom((value) => {
    if (Object.keys(value).length === 0) {
      throw new Error("At least one field is required for update.");
    }
    return true;
  }),

  body("customerName").optional().trim().notEmpty(),
  body("customerEmail").optional({ values: "falsy" }).isEmail(),
  body("customerPhone").optional().isString(),
  body("travelDate").optional().isISO8601(),
  body("travelers").optional().isInt({ min: 1 }),
  body("validUntil").optional().isISO8601(),

  body("additionalCharges").optional().isObject(),

  body("additionalCharges.hotel").optional().isFloat({ min: 0 }),
  body("additionalCharges.transport").optional().isFloat({ min: 0 }),
  body("additionalCharges.food").optional().isFloat({ min: 0 }),
  body("additionalCharges.sightseeing").optional().isFloat({ min: 0 }),

  body("discountPercentage").optional().isFloat({ min: 0, max: 100 }),
  body("taxPercentage").optional().isFloat({ min: 0, max: 100 }),

  handleValidation,
];

// Update quotation status
const validateQuotationStatus = [
  body("status")
    .isIn(quotationStatuses)
    .withMessage("Invalid quotation status."),

  handleValidation,
];

// Filter quotations
const validateQuotationFilters = [
  query("status")
    .optional()
    .isIn(quotationStatuses)
    .withMessage("Invalid quotation status."),

  query("search").optional().isString(),

  handleValidation,
];

module.exports = {
  validateQuotationCreate,
  validateQuotationFilters,
  validateQuotationStatus,
  validateQuotationUpdate,
};

