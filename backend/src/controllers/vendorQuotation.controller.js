const quotationService = require("../services/vendorQuotation.service");

const createQuotation = async (req, res, next) => {
  try {
    const quotation = await quotationService.createQuotation(
      req.auth.id,
      req.body
    );

    return res.status(201).json({
      success: true,
      message: "Quotation created successfully.",
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

const listQuotations = async (req, res, next) => {
  try {
    const quotations = await quotationService.listQuotations(
      req.auth.id,
      req.query
    );

    return res.status(200).json({
      success: true,
      data: quotations,
    });
  } catch (error) {
    next(error);
  }
};


const getQuotationStats = async (req, res, next) => {
  try {
    const stats = await quotationService.getQuotationStats(req.auth.id);

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};



const updateQuotationStatus = async (req, res, next) => {
  try {
    const quotation = await quotationService.updateQuotationStatus(
      req.auth.id,
      req.params.quotationId,
      req.body.status
    );

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Quotation status updated successfully.",
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};


const updateQuotation = async (req, res, next) => {
  try {
    const quotation = await quotationService.updateQuotation(
      req.auth.id,
      req.params.quotationId,
      req.body
    );

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Quotation updated successfully.",
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};


const deleteQuotation = async (req, res, next) => {
  try {
    const quotation = await quotationService.deleteQuotation(
      req.auth.id,
      req.params.quotationId
    );

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Quotation deleted successfully.",
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

const getQuotation = async (req, res, next) => {
  try {
    const quotation = await quotationService.getQuotation(
      req.auth.id,
      req.params.quotationId
    );

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getQuotationStats,
  updateQuotationStatus,
  createQuotation,
  listQuotations,
  getQuotation,
  updateQuotation,
  deleteQuotation,
};