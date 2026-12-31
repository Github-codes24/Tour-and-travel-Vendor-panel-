const express = require("express");
const { adminAuth } = require("../middlewares/adminAuth.middleware");
const controller = require("../controllers/adminVendorPayout.controller");

const router = express.Router();
router.use(adminAuth);
router.get("/", controller.list);
router.patch("/:payoutId/status", controller.updateStatus);

module.exports = router;
