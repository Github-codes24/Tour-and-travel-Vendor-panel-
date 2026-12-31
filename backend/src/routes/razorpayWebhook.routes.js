const express = require("express");
const controller = require("../controllers/razorpayWebhook.controller");

const router = express.Router();
router.post("/razorpay", express.raw({ type: "application/json", limit: "1mb" }), controller.receive);

module.exports = router;
