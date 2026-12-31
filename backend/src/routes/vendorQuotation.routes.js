
const express = require("express");
const vendorAuth = require("../middlewares/vendorAuth.middleware");
const controller = require("../controllers/vendorQuotation.controller");

const {
  validateQuotationCreate,
  validateQuotationFilters,
  validateQuotationStatus,
  validateQuotationUpdate,
} = require("../validators/vendorQuotation.validator");

const router = express.Router();

router.use(vendorAuth);

// Dashboard statistics
router.get("/stats", controller.getQuotationStats);

// Create quotation
router.post("/", validateQuotationCreate, controller.createQuotation);

// Get all quotations
router.get("/", validateQuotationFilters, controller.listQuotations);

// Update quotation status
router.patch(
  "/:quotationId/status",
  validateQuotationStatus,
  controller.updateQuotationStatus
);

// Update quotation details
router.patch(
  "/:quotationId",
  validateQuotationUpdate,
  controller.updateQuotation
);

// Delete quotation
router.delete(
  "/:quotationId",
  controller.deleteQuotation
);

// Get quotation details
router.get("/:quotationId", controller.getQuotation);

module.exports = router;

