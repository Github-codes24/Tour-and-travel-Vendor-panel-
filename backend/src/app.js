const express = require("express");
const cors = require("cors");

const adminAuthRoutes = require("./routes/adminAuth.routes");
const userAuthRoutes = require("./routes/userAuth.routes");
const userPanelRoutes = require("./routes/userPanel.routes");
const userPanelController = require("./controllers/userPanel.controller");
const vendorAuthRoutes = require("./routes/vendorAuth.routes");
const vendorTourRoutes = require("./routes/vendorTour.routes");
const vendorProfileRoutes = require("./routes/vendorProfile.routes");
const vendorPortalRoutes = require("./routes/vendorPortal.routes");
const vendorQuotationRoutes = require("./routes/vendorQuotation.routes");
const customerTravelRoutes = require("./routes/customerTravel.routes");
const adminVendorPayoutRoutes = require("./routes/adminVendorPayout.routes");
const razorpayWebhookRoutes = require("./routes/razorpayWebhook.routes");
const vendorPayoutAccountRoutes = require("./routes/vendorPayoutAccount.routes");
const enquiryRoutes = require("./routes/enquiry.routes");
const callRoutes = require("./routes/call.routes");
const vendorEnquiryRoutes = require("./routes/vendorEnquiry.routes");
const vendorCallRoutes = require("./routes/vendorCall.routes");
const vendorReportsRoutes = require("./routes/vendorReports.routes");
const adminReportsRoutes = require("./routes/adminReports.routes");
const vendorSettingsRoutes = require("./routes/vendorSettings.routes");
const { errorHandler } = require("./middlewares/error.middleware");

const app = express();

// Common Middlewares
app.use(cors());
// Keep this before JSON parsing so webhook signatures use the exact request bytes.
const userRazorpayWebhook = express.Router();
userRazorpayWebhook.post(
    "/",
    express.raw({ type: "application/json", limit: "1mb" }),
    userPanelController.razorpayWebhook
);
app.use("/api/v1/user/payments/razorpay/webhook", userRazorpayWebhook);

app.use(express.urlencoded({ extended: true }));
app.use("/api/v1/webhooks", razorpayWebhookRoutes);
app.use(express.json({ limit: "10kb" }));

// Health Check API
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Tour & Travel Backend is running"
    });
});

app.get("/api/v1", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Tour & Travel API is running",
        version: "v1",
        endpoints: {
            vendorAuth: "/api/v1/vendor/auth",
            vendorProfile: "/api/v1/vendor/profile",
            vendorTours: "/api/v1/vendor/tours",
            vendorDashboard: "/api/v1/vendor/dashboard",
            userTours: "/api/v1/tours",
            userBookings: "/api/v1/bookings"
        }
    });
});

// Admin Authentication Routes
app.use("/api/v1/admin/auth", adminAuthRoutes);
app.use("/api/v1/admin/vendor-payouts", adminVendorPayoutRoutes);
app.use("/api/v1/enquiries", enquiryRoutes);
app.use("/api/v1/calls", callRoutes);
app.use("/api/v1/admin/reports", adminReportsRoutes);

// User Authentication Routes
app.use("/api/v1/user/auth", userAuthRoutes);
app.use("/api/v1/user", userPanelRoutes);
app.use("/api/v1", customerTravelRoutes);

// Vendor Authentication Routes
app.use("/api/v1/vendor/auth", vendorAuthRoutes);
app.use("/api/v1/vendor/profile", vendorProfileRoutes);
app.use("/api/v1/vendor/settings", vendorSettingsRoutes);
app.use("/api/v1/vendor/payout-account", vendorPayoutAccountRoutes);
app.use("/api/v1/vendor/tours", vendorTourRoutes);
app.use("/api/v1/vendor/quotations", vendorQuotationRoutes);
app.use("/api/v1/vendor", vendorPortalRoutes);
app.use("/api/v1/vendor/enquiries", vendorEnquiryRoutes);
app.use("/api/v1/vendor/calls", vendorCallRoutes);
app.use("/api/v1/vendor/reports", vendorReportsRoutes);

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

// Global Error Handler (must be last)
app.use(errorHandler);

module.exports = app;
