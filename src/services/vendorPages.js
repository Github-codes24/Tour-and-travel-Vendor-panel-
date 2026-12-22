// Fetch all vendor pages before grouping. One account's bookings and receipts
// may span several pages, regardless of the visible customer page size.
export async function readVendorPages(request, key, active = () => true) {
  const limit = 50;
  const result = [];
  const seen = new Set();
  for (let page = 1; active(); page++) {
    const response = await request({ page, limit });
    const data = response?.data?.data ?? response?.data ?? response;
    const rows = data?.[key] ?? response?.[key] ?? data?.items ?? data;
    if (!Array.isArray(rows)) throw new Error("Missing vendor records.");
    const meta = data?.pagination ?? response?.data?.pagination ?? response?.pagination ?? data?.meta ?? response?.data?.meta ?? response?.meta ?? data;
    const pages = Number(meta.totalPages ?? meta.pages);
    const total = Number(meta.total ?? meta.totalItems ?? meta.totalRecords);
    const more = meta.hasNextPage ?? meta.hasNext;
    const fingerprint = JSON.stringify(rows.map((row) => row?._id ?? row?.id ?? row?.transactionId ?? row?.reviewId ?? row?.bookingId ?? row));
    if (seen.has(fingerprint) || (!rows.length && (page < pages || result.length < total))) {
      throw new Error("Incomplete vendor records.");
    }
    seen.add(fingerprint);
    result.push(...rows);
    if (typeof more === "boolean" ? !more :
        Number.isFinite(pages) ? page >= pages :
        Number.isFinite(total) ? result.length >= total :
        rows.length < (Number(meta.limit) || limit)) return result;
  }
  throw new Error("Vendor session changed.");
}
