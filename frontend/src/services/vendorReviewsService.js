import { apiRequest, buildQueryString } from "./apiClient";

/**
 * 23) List vendor reviews.
 * GET /vendor/reviews?page=1&limit=20
 */
export async function listVendorReviews({ page = 1, limit = 20 } = {}) {
  const qs = buildQueryString({ page, limit });
  return apiRequest(`/vendor/reviews${qs}`, {
    method: "GET",
    fallbackError: "Unable to load vendor reviews.",
  });
}

/**
 * 24) Submit a response to a review.
 * PATCH /vendor/reviews/:reviewId/response
 */
export async function respondToReview(reviewId, response) {
  return apiRequest(
    `/vendor/reviews/${encodeURIComponent(reviewId)}/response`,
    {
      method: "PATCH",
      body: { response: response?.trim() || "" },
      fallbackError: "Unable to submit review response.",
    },
  );
}
