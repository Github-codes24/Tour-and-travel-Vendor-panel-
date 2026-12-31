const service = require("../services/vendorTour.service");

const create = async (req, res, next) => {
  try {
    const tour = await service.createTour(req.auth.id, req.body);
    return res.status(201).json({ success: true, message: "Tour created successfully.", data: tour });
  } catch (error) { next(error); }
};

const list = async (req, res, next) => {
  try {
    const page = Number.parseInt(req.query.page || "1", 10);
    const limit = Number.parseInt(req.query.limit || "20", 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "page must be positive and limit must be from 1 to 100." });
    }
    const data = await service.listTours(req.auth.id, { status: req.query.status, page, limit });
    return res.status(200).json({ success: true, message: "Tours fetched successfully.", data });
  } catch (error) { next(error); }
};

const get = async (req, res, next) => {
  try {
    const tour = await service.getTour(req.auth.id, req.params.tourId);
    return res.status(200).json({ success: true, message: "Tour fetched successfully.", data: tour });
  } catch (error) { next(error); }
};

const update = async (req, res, next) => {
  try {
    const tour = await service.updateTour(req.auth.id, req.params.tourId, req.body);
    return res.status(200).json({ success: true, message: "Tour updated successfully.", data: tour });
  } catch (error) { next(error); }
};

const remove = async (req, res, next) => {
  try {
    await service.deleteTour(req.auth.id, req.params.tourId);
    return res.status(200).json({ success: true, message: "Tour deleted successfully." });
  } catch (error) { next(error); }
};

module.exports = { create, list, get, update, remove };
