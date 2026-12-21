const UI_TO_API_STATUS = {
  Draft: "draft",
  Published: "published",
  Archived: "archived",
  draft: "draft",
  published: "published",
  archived: "archived",
};

const API_TO_UI_STATUS = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export function toApiTourStatus(status) {
  return UI_TO_API_STATUS[status] || "draft";
}

export function toUiTourStatus(status) {
  if (!status) return "Draft";
  return API_TO_UI_STATUS[String(status).toLowerCase()] || status;
}

export function parseDurationDays(durationValue) {
  if (typeof durationValue === "number" && Number.isFinite(durationValue)) {
    return Math.max(1, Math.round(durationValue));
  }
  const match = String(durationValue || "").match(/\d+/);
  return match ? Math.max(1, Number(match[0])) : 1;
}

export function mapApiTourToPackage(tour) {
  if (!tour) return null;

  const id = tour._id || tour.id;
  const durationDays = Number(tour.durationDays) || parseDurationDays(tour.duration);
  const pricePerPerson = Number(tour.pricePerPerson ?? tour.price ?? 0);
  const capacity = Number(tour.capacity ?? tour.seats ?? 0);

  return {
    ...tour,
    id,
    _id: id,
    name: tour.title || tour.name || "Untitled Tour",
    title: tour.title || tour.name || "Untitled Tour",
    description: tour.description || "",
    destination: tour.destination || "",
    durationDays,
    duration: tour.duration || `${durationDays} Days`,
    pricePerPerson,
    price: pricePerPerson,
    capacity,
    seats: capacity,
    booked: Number(tour.booked ?? 0),
    inclusions: Array.isArray(tour.inclusions) ? tour.inclusions : [],
    status: toUiTourStatus(tour.status),
    apiStatus: toApiTourStatus(tour.status),
  };
}

export function extractToursArray(result) {
  if (Array.isArray(result?.data?.tours)) return result.data.tours;
  if (Array.isArray(result?.data?.data?.tours)) return result.data.data.tours;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.data?.data)) return result.data.data;
  if (Array.isArray(result?.tours)) return result.tours;
  if (Array.isArray(result)) return result;
  return [];
}

export function extractSingleTour(result) {
  return result?.data?.tour || result?.data || result?.tour || result || null;
}
