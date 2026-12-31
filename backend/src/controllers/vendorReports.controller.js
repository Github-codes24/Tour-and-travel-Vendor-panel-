const service = require("../services/vendorReports.service");

const wrap = (handler) => async (req, res, next) => {
    try {
        await handler(req, res);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    overview: wrap(async (req, res) => {
        const data = await service.getOverview(req.auth.id);

        res.status(200).json({
            success: true,
            message: "Vendor analytics overview fetched successfully.",
            data
        });
    }),

    sales: wrap(async (req, res) => {
        const data = await service.getSalesReport(
            req.auth.id,
            req.query
        );

        res.status(200).json({
            success: true,
            message: "Vendor sales report fetched successfully.",
            data
        });
    }),

    bookingAnalytics: wrap(async (req, res) => {
        const data = await service.getBookingAnalytics(
            req.auth.id,
            req.query
        );

        res.status(200).json({
            success: true,
            message: "Vendor booking analytics fetched successfully.",
            data
        });
    }),

    revenue: wrap(async (req, res) => {
        const data = await service.getRevenueReport(
            req.auth.id,
            req.query
        );

        res.status(200).json({
            success: true,
            message: "Vendor revenue report fetched successfully.",
            data
        });
    }),

    packagePerformance: wrap(async (req, res) => {
        const data = await service.getPackagePerformance(
            req.auth.id,
            req.query
        );

        res.status(200).json({
            success: true,
            message: "Vendor package performance report fetched successfully.",
            data
        });
    }),
    customerInsights: wrap(async (req, res) => {
    const data = await service.getCustomerInsights(
        req.auth.id,
        req.query
    );

    res.status(200).json({
        success: true,
        message: "Vendor customer insights fetched successfully.",
        data
    });
 }),
  expenseReport: wrap(async (req, res) => {
    const data = await service.getExpenseReport(
        req.auth.id,
        req.query
    );

    res.status(200).json({
        success: true,
        message: "Vendor expense report fetched successfully.",
        data
     });
  }),
  profitLoss: wrap(async (req, res) => {
    const data = await service.getProfitLossReport(
        req.auth.id,
        req.query
    );

    res.status(200).json({
        success: true,
        message: "Vendor profit and loss report fetched successfully.",
        data
    });
  })
};