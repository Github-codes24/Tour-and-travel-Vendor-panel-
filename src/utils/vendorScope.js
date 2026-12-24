import { getLocalVendorIdentity, LOCAL_AUTH_ENABLED } from "./localVendorAuth";
import { getVendorSession } from "./vendorAuthStorage";

export function recordId(value) {
  const raw =
    value && typeof value === "object" ? (value._id ?? value.id) : value;
  if (typeof raw !== "string" && !Number.isSafeInteger(raw)) return "";
  const id = String(raw).trim();
  return /^[\w@+:-][\w.@+:-]{0,159}$/.test(id) &&
    !/^(null|undefined|nan)$/i.test(id)
    ? id
    : "";
}

export function currentVendorScope() {
  if (LOCAL_AUTH_ENABLED) {
    const email = getLocalVendorIdentity()?.trim().toLowerCase();
    return email ? { id: email, email, local: true } : null;
  }
  const session = getVendorSession();
  if (!session?.token) return null;
  const vendor = session.vendor;
  const email = String(
    vendor?.email ?? vendor?.vendorEmail ?? vendor?.account?.email ?? "",
  )
    .trim()
    .toLowerCase();
  const id = recordId(vendor?.vendorId ?? vendor?.vendor_id ?? vendor) || email;
  return id ? { id, email, local: false } : null;
}

export function isDemoVendorScope(scope) {
  const configured = String(
    import.meta.env.VITE_DEMO_VENDOR_EMAIL || "test@gmail.com",
  )
    .trim()
    .toLowerCase();

  return Boolean(
    scope?.email && scope.email.trim().toLowerCase() === configured,
  );
}

// Only authenticated vendor API results (or children of an owned booking) can
// inherit their scope. A browser storage key on its own never proves ownership.
export function belongsToVendor(row, scope, inherited = false) {
  if (!row || !scope?.id) return false;
  const ids = [row.vendorId, row.vendor_id, row.vendor].filter(
    (v) => v != null,
  );
  const email = row.vendorEmail ?? row.vendor?.email;
  if (
    email != null &&
    (!scope.email || String(email).trim().toLowerCase() !== scope.email)
  )
    return false;
  if (!ids.length) return Boolean(email) || inherited;
  return ids.every((v) => {
    const id = recordId(v);
    return id === scope.id || (scope.local && id.toLowerCase() === scope.email);
  });
}

export function customerIdOf(row) {
  return recordId(
    row?.customerId ??
      row?.customer_id ??
      row?.customer?._id ??
      row?.customer?.id ??
      row?.userId ??
      row?.user_id ??
      row?.user,
  );
}

export function bookingIdOf(row) {
  return recordId(row?._id ?? row?.id ?? row?.bookingId ?? row?.booking_id);
}

export function packageIdOf(row) {
  return recordId(
    row?.packageId ??
      row?.package_id ??
      row?.pkgId ??
      row?.tourId ??
      row?.tour ??
      row?.package?._id ??
      row?.package?.id,
  );
}

export function ownedBooking(row, scope, inherited = !scope?.local) {
  return Boolean(
    bookingIdOf(row) &&
    belongsToVendor(row, scope, inherited) &&
    (!row.tour || belongsToVendor(row.tour, scope, true)) &&
    (!row.package || belongsToVendor(row.package, scope, true)) &&
    (!row.customer || belongsToVendor(row.customer, scope, true)),
  );
}
