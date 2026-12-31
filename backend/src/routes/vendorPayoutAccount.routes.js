const express = require("express");
const vendorAuth = require("../middlewares/vendorAuth.middleware");
const controller = require("../controllers/vendorPayoutAccount.controller");

const router = express.Router();
router.use(vendorAuth);
router.get("/", controller.get);
router.post("/", controller.validateBankAccount, controller.create);

module.exports = router;
