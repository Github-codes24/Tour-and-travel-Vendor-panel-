const express = require("express");
const vendorAuth = require("../middlewares/vendorAuth.middleware");
const controller = require("../controllers/vendorReports.controller");
const router = express.Router();

router.use(vendorAuth);

router.get("/overview", controller.overview);
router.get("/sales", controller.sales);
router.get("/bookings", controller.bookingAnalytics);
router.get("/revenue", controller.revenue);
router.get("/package-performance", controller.packagePerformance);
router.get("/customer-insights", controller.customerInsights);
router.get("/expenses", controller.expenseReport);
router.get("/profit-loss", controller.profitLoss);
module.exports = router;