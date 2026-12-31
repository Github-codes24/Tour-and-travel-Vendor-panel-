const service = require("../services/vendorPortal.service");

const list = async (req, res, next) => {
  try {
    const page = Number.parseInt(req.query.page || "1", 10);
    const limit = Number.parseInt(req.query.limit || "20", 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "page must be positive and limit must be from 1 to 100." });
    }
    const allowedStatuses = ["requested", "processing", "paid", "rejected", "reversed"];
    if (req.query.status && !allowedStatuses.includes(req.query.status)) {
      return res.status(400).json({ success: false, message: `status must be one of: ${allowedStatuses.join(", ")}.` });
    }
    const data = await service.listAllPayouts({ status: req.query.status, page, limit });
    return res.status(200).json({ success: true, message: "Vendor payout requests fetched successfully.", data });
  } catch (error) { next(error); }
};

const updateStatus = async (req, res, next) => {
  try {
    const { status, reference = "", adminNote = "" } = req.body || {};
    if (!["processing", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "status must be processing or rejected. RazorpayX webhooks confirm completed transfers." });
    }
    if (typeof reference !== "string" || reference.length > 120 || typeof adminNote !== "string" || adminNote.length > 500) {
      return res.status(400).json({ success: false, message: "reference or adminNote is invalid." });
    }
    if (Object.keys(req.body || {}).some((key) => !["status", "reference", "adminNote"].includes(key))) {
      return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
    }
    const payout = await service.processPayout(req.admin.id, req.params.payoutId, { status, reference, adminNote });
    return res.status(200).json({ success: true, message: "Payout status updated successfully.", data: payout });
  } catch (error) { next(error); }
};

module.exports = { list, updateStatus };
