const express = require("express");
const controller = require("../controllers/call.controller");
const { adminAuth } = require("../middlewares/adminAuth.middleware");

const router = express.Router();

// Admin Authentication
router.use(adminAuth);

// Create Call Record for an Enquiry
router.post("/enquiry/:enquiryId", controller.createCall);

// Get All Call History
router.get("/", controller.listCalls);

// Get Single Call Record
router.get("/:callId", controller.getCall);

// Update Call Record
router.patch("/:callId", controller.updateCall);

// Delete Call Record
router.delete("/:callId", controller.deleteCall);

module.exports = router;