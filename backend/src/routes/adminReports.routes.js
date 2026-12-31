const express = require("express");
const { adminAuth } = require("../middlewares/adminAuth.middleware");
const controller = require("../controllers/adminReports.controller");

const router = express.Router();

// Admin authentication
router.use(adminAuth);

// Reports & Analytics APIs
router.get("/overview", controller.overview);
router.get("/sales", controller.sales);
router.get("/bookings", controller.bookings);
router.get("/revenue", controller.revenue);
router.get("/vendors", controller.vendors);
router.get("/customers", controller.customers);
router.get("/expenses", controller.expenses);
router.get("/profit-loss", controller.profitLoss);

module.exports = router;