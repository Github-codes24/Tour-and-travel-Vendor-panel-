import { apiRequest, buildQueryString } from "./apiClient";

/**
 * 7) Create a new tour (starts in draft status).
 * POST /vendor/tours
 */
export async function createTour(payload) {
  return apiRequest("/vendor/tours", {
    method: "POST",
    body: payload,
    fallbackError: "Unable to create tour.",
  });
}

/**
 * 8) List vendor tours with optional pagination and status filter.
 * GET /vendor/tours?page=1&limit=20&status=draft
 */
export async function listTours({ page = 1, limit = 20, status } = {}) {
  const qs = buildQueryString({ page, limit, status });
  return apiRequest(`/vendor/tours${qs}`, {
    method: "GET",
    fallbackError: "Unable to load tours.",
  });
}

/**
 * 9) Get a single tour by ID.
 * GET /vendor/tours/:tourId
 */
export async function getTourById(tourId) {
  return apiRequest(`/vendor/tours/${encodeURIComponent(tourId)}`, {
    method: "GET",
    fallbackError: "Unable to load tour details.",
  });
}

/**
 * 10) Update or publish a tour (status: draft | published | archived).
 * PATCH /vendor/tours/:tourId
 */
export async function updateTour(tourId, payload) {
  return apiRequest(`/vendor/tours/${encodeURIComponent(tourId)}`, {
    method: "PATCH",
    body: payload,
    fallbackError: "Unable to update tour.",
  });
}

/**
 * 11) Delete a tour.
 * DELETE /vendor/tours/:tourId
 */
export async function deleteTour(tourId) {
  return apiRequest(`/vendor/tours/${encodeURIComponent(tourId)}`, {
    method: "DELETE",
    fallbackError: "Unable to delete tour.",
  });
}
