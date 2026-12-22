import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Search,
  CalendarDays,
  Users,
  IndianRupee,
  Eye,
  MapPin,
  Clock3,
  Phone,
  Mail,
  Download,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowUpRight,
  Ticket,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  BedDouble,
  IdCard,
  Plane,
  Printer,
  ShieldAlert,
  Utensils,
} from "lucide-react";
import {
  getVendorBookingById,
  listVendorBookings,
  updateVendorBookingStatus,
  vendorTransitions,
} from "../../services/vendorBookingsService";
import { SalesError } from "../../components/vendor/SalesList";
import { readVendorPages } from "../../services/vendorPages";
import { loadVendorCatalog } from "../../services/vendorCatalog";
import { getBookings } from "../../utils/bookingStorage";
import { updateBooking } from "../../utils/bookingStorage";
import { customerDemo, demoDetail } from "../../data/customerDemo";
import { belongsToVendor, bookingIdOf, currentVendorScope, customerIdOf, recordId, ownedBooking } from "../../utils/vendorScope";

const statusStyles = {
  confirmed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "on hold": "bg-amber-50 text-amber-700 ring-amber-200",
  "reschedule requested": "bg-sky-50 text-sky-700 ring-sky-200",
  "cancellation requested": "bg-rose-50 text-rose-700 ring-rose-200",
  "pending payment": "bg-amber-50 text-amber-700 ring-amber-200",
  inquiry: "bg-amber-50 text-amber-700 ring-amber-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-200",
  completed: "bg-blue-50 text-blue-700 ring-blue-200",
};

async function changeBooking(booking, status, reason, extra = {}) {
  const scope = currentVendorScope();
  if (!scope || scope.local || !ownedBooking(booking, scope)) throw new Error("Booking unavailable.");
  const result = await updateVendorBookingStatus(booking.id, status, booking.status, reason, extra);
  const updated = result?.data?.booking || result?.booking || result?.data;
  if (currentVendorScope()?.id !== scope.id || (updated && (!ownedBooking(updated, scope) ||
      bookingIdOf(updated) !== booking.id || (customerIdOf(updated) && customerIdOf(booking) &&
      customerIdOf(updated) !== customerIdOf(booking))))) throw new Error("Unable to verify the updated booking.");
  window.dispatchEvent(new Event("bookings:updated"));
  return updated ? mapApiBookingToVendorBooking({ ...booking, status, ...updated }) : { ...booking, status };
}

function mapApiBookingToVendorBooking(booking) {
  if (!booking) return null;
  const id = bookingIdOf(booking);
  const travelDate = booking.travelDate
    ? String(booking.travelDate).slice(0, 10)
    : booking.departureDate || "";

  return {
    ...booking,
    id,
    bookingId: id,
    customer: booking.customerName || booking.customer?.fullName || booking.customer?.name ||
      booking.user?.name || (typeof booking.customer === "string" && booking.customer) || "Customer",
    email: booking.customerEmail || booking.email || booking.customer?.email || booking.contact?.email || "",
    phone: booking.customerPhone || booking.phone || booking.customer?.phone || booking.contact?.mobile || "",
    packageName:
      booking.tour?.title ||
      booking.packageName ||
      booking.destination ||
      "Tour Package",
    destination: booking.destination || booking.tour?.destination || "",
    departureDate: travelDate,
    travelers: Array.isArray(booking.travelers) ? booking.travelers.length : Number(booking.travelers || booking.travellers?.length || 0),
    amount: Number(booking.totalAmount ?? booking.amount ?? 0),
    status: String(booking.status || booking.bookingStatus || booking.booking_status || "inquiry").toLowerCase().replaceAll("_", " "),
    statusHistory: Array.isArray(booking.statusHistory) ? booking.statusHistory :
      (booking.isDemo && String(booking.status || "").toLowerCase().replaceAll("_", " ") === "confirmed"
        ? [{ from: "Pending Payment", to: "Confirmed", reason: "Demo: advance payment verification completed.", updatedBy: "System", at: booking.updatedAt || booking.createdAt || new Date().toISOString() }]
        : []),
    bookedOn: booking.createdAt || booking.bookedOn || "",
    paymentStatus: String(booking.paymentStatus || (booking.advancePaid ? "partially paid" : "pending")).toLowerCase().replaceAll("_", " "),
    advancePaid: booking.advancePaid ?? booking.advance ?? null,
    balanceAmount: booking.balanceAmount ?? ((booking.totalPaid ?? booking.paidAmount) != null ? Math.max(0, Number(booking.totalAmount ?? booking.amount ?? 0) - Number(booking.totalPaid ?? booking.paidAmount)) : null),
    travellers: Array.isArray(booking.travellers) ? booking.travellers : Array.isArray(booking.travelers) ? booking.travelers : [],
    rooms: Array.isArray(booking.rooms) ? booking.rooms : [],
  };
}

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

let bookingListCache = null;
const DEMO_BOOKING_OVERRIDES_KEY = "tour_vendor_demo_booking_overrides_v1";

function readDemoBookingOverrides() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEMO_BOOKING_OVERRIDES_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveDemoBookingOverrides(next) {
  localStorage.setItem(DEMO_BOOKING_OVERRIDES_KEY, JSON.stringify(next));
}

function addVendorNotification(title, message, bookingId) {
  try {
    const key = "vendor_notifications";
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    const notifications = Array.isArray(stored) ? stored : [];
    notifications.unshift({
      id: `${Date.now()}-${bookingId}`,
      title,
      message,
      category: "Bookings",
      type: "booking",
      date: new Date().toISOString(),
      read: false,
      priority: "normal",
      reference: bookingId,
    });
    localStorage.setItem(key, JSON.stringify(notifications));
  } catch {
    // Notification storage is optional when the notifications module is unavailable.
  }
}

function scopeLocalOrDemo(booking) {
  return Boolean(currentVendorScope()?.local || booking?.isDemo);
}

const formatDate = (date) => {
  if (!date) return "—";
  const value = new Date(date.length === 10 ? `${date}T00:00:00` : date);
  if (Number.isNaN(value.getTime())) return "—";
  return value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Returns e.g. [1, "...", 4, 5, 6, "...", 12]
function getPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("...");
  pages.push(total);

  return pages;
}

function toVendorBooking(booking) {
  const travellers = Array.isArray(booking.travellers)
    ? booking.travellers
    : [];
  const contact = booking.contact || {};

  return mapApiBookingToVendorBooking({
    ...booking,
    customerName: booking.customerName || booking.customer?.name || contact.name || contact.fullName,
    email: booking.email || booking.customer?.email || contact.email,
    phone: booking.phone || [contact.code, contact.mobile || contact.phone]
      .filter(Boolean)
      .join(" "),
    packageName: booking.packageName || booking.pkgTitle || booking.package_name,
    destination: booking.destination || booking.city,
    departureDate: booking.departureDate || booking.date || booking.travel_date,
    bookedOn: booking.bookedOn || booking.bookingDate || booking.booking_date || "—",
    travelers: booking.travelers || travellers.length,
    amount: booking.amount ?? booking.total ?? booking.total_amount,
    status: booking.status || booking.booking_status || "pending",
  });
}

function BookingBack({ className, label }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  return state?.fromCustomer ? (
    <button type="button" onClick={() => navigate(-1)} className={className}>
      {!label && <ArrowLeft size={16} />} {label || "Back to Customer"}
    </button>
  ) : (
    <Link to="/vendor/bookings" className={className}>
      {!label && <ArrowLeft size={16} />} {label || "Back to bookings"}
    </Link>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        statusStyles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status === "confirmed" && <CheckCircle2 size={13} />}
      {status === "pending" && <Clock size={13} />}
      {status === "cancelled" && <XCircle size={13} />}
      <span className="capitalize">{status}</span>
    </span>
  );
}

function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="h-full min-h-[156px] rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex h-full items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="min-h-9 text-sm font-medium leading-4 text-slate-500">{title}</p>
          <h3 className="mt-1 text-xl font-bold leading-tight tracking-tight text-slate-900 [overflow-wrap:anywhere] xl:text-[1.35rem]">
            {value}
          </h3>
          <p className="mt-2 min-h-8 text-xs leading-4 text-slate-500">{description}</p>
        </div>

        <div className={`shrink-0 rounded-xl p-2 ${color}`}>
          <Icon size={18} />
        </div>
      </div>
    </div>
  );
}

function BookingDetailsPageContent({ booking }) {
  if (!booking) return null;
  const travellers = Array.isArray(booking.travellers)
    ? booking.travellers
    : [];
  const rooms = Array.isArray(booking.rooms) ? booking.rooms : [];
  const emergency = booking.emergencyContact || {};
  const guestCount = travellers.length || booking.travelers || 0;
  const payment = booking.paymentStatus || "not available";
  const money = (value) => value != null && value !== "" && Number.isFinite(Number(value)) ? formatCurrency(Number(value)) : "Not available";
  const history = Array.isArray(booking.statusHistory) ? booking.statusHistory : [];
  const latestRequest = (status) => [...history].reverse().find(item => String(item.to || "").toLowerCase().replaceAll("_", " ") === status);
  const reschedule = latestRequest("reschedule requested");
  const cancellation = latestRequest("cancellation requested");
  const departureTime = booking.departureDate
    ? new Date(`${String(booking.departureDate).slice(0, 10)}T00:00:00`).getTime()
    : Number.NaN;
  const daysUntilDeparture = Number.isNaN(departureTime)
    ? null
    : Math.ceil((departureTime - new Date().setHours(0, 0, 0, 0)) / 86400000);
  const tripCountdown =
    booking.status === "cancelled"
      ? "Cancelled"
      : booking.status === "completed"
        ? "Trip completed"
        : daysUntilDeparture === null
        ? "Date not provided"
        : daysUntilDeparture < 0
          ? "Departure date passed"
          : daysUntilDeparture === 0
            ? "Departure today"
            : daysUntilDeparture === 1
              ? "Departure tomorrow"
              : `Departure in ${daysUntilDeparture} days`;
  const timeline = [
    { label: "Booking received", date: booking.bookedOn },
    booking.updatedAt && {
      label: "Booking details last updated",
      date: booking.updatedAt,
    },
    booking.status === "confirmed" && {
      label: "Booking confirmed",
      date: booking.confirmedAt || history.find(item => String(item.to || "").toLowerCase() === "confirmed")?.at,
    },
    booking.status === "cancelled" && {
      label: "Booking cancelled",
      date: booking.cancelledAt || history.find(item => String(item.to || "").toLowerCase() === "cancelled")?.at,
    },
    { label: "Departure", date: booking.departureDate },
  ].filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm">
      <section className="relative isolate overflow-hidden bg-violet-950 px-5 py-8 text-white sm:px-8 sm:py-10">
        {booking.pkgImage && (
          <img
            src={booking.pkgImage}
            alt=""
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-slate-950/55" />
        <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[1fr_300px]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
            <BookingBack
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
            />
              {/* <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-50 print:hidden"
              >
                <Printer size={16} /> Print Details
              </button> */}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <StatusBadge status={booking.status} />
              <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-900">
                {tripCountdown}
              </span>
            </div>
            <h1
              id="booking-details-title"
              className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl"
            >
              {booking.packageName}
            </h1>
            {booking.isDemo && (
              <span className="mt-2 inline-flex rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
                Sample booking
              </span>
            )}
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-violet-100">
              <Ticket size={16} />
              Booking ID
              <span className="font-mono font-semibold text-white">
                {booking.id}
              </span>
            </p>
            <p className="mt-2 flex items-center gap-2 text-sm text-violet-100/90">
              <MapPin size={16} />
              {booking.destination}
            </p>
          </div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-violet-900 ring-4 ring-white/80">
            {booking.pkgImage ? (
              <img
                src={booking.pkgImage}
                alt={booking.packageName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-violet-100">
                <Plane size={42} />
              </div>
            )}
            <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-violet-800">
              {booking.destination}
            </span>
          </div>
        </div>
      </section>

      <main className="relative z-10 mx-auto max-w-5xl space-y-6 px-4 pb-8 sm:px-6">
        <section className="relative -mt-5 grid overflow-hidden rounded-2xl bg-white shadow-lg sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Travel date",
              value: formatDate(booking.departureDate),
              Icon: CalendarDays,
            },
            { label: "Destination", value: booking.destination, Icon: MapPin },
            {
              label: "Travellers",
              value: `${guestCount} ${guestCount === 1 ? "person" : "people"}`,
              Icon: Users,
            },
            {
              label: "Total amount",
              value: formatCurrency(booking.amount),
              Icon: IndianRupee,
            },
          ].map(({ label, value, Icon }) => (
            <div
              key={label}
              className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-0 sm:border-r lg:border-b-0"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700">
                <Icon size={19} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="truncate font-bold text-slate-900">{value}</p>
              </div>
            </div>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Customer & contact details
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Primary contact for this booking
                </p>
              </div>
              <Users className="text-violet-700" size={22} />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Customer name
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {booking.customer}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Booking date
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatDate(booking.bookedOn)}
                </p>
              </div>
              <p className="flex min-w-0 items-center gap-2 break-all text-sm text-slate-600">
                <Mail size={16} className="shrink-0 text-violet-700" />
                {booking.email || "Email not provided"}
              </p>
              <p className="flex items-center gap-2 text-sm text-slate-600">
                <Phone size={16} className="shrink-0 text-violet-700" />
                {booking.phone || "Phone not provided"}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-violet-500 text-white">
                <Clock size={19} />
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Booking timeline
              </h2>
            </div>
            <ol className="mt-5 space-y-4">
              {timeline.map((event, index) => (
                <li
                  key={`${event.label}-${index}`}
                  className="relative flex gap-3"
                >
                  {index < timeline.length - 1 && (
                    <span className="absolute left-[11px] top-6 h-[calc(100%+0.25rem)] w-px bg-slate-200" />
                  )}
                  <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700">
                    {index === timeline.length - 1 ? (
                      <Plane size={13} />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {event.label}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(event.date)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Room & guest breakdown
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {rooms.length} {rooms.length === 1 ? "room" : "rooms"} ·{" "}
                {travellers.length}{" "}
                {travellers.length === 1 ? "traveller" : "travellers"}
              </p>
            </div>
            <BedDouble className="text-violet-700" size={22} />
          </div>
          {rooms.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room, index) => (
                <div
                  key={`${booking.id}-room-${index}`}
                  className="rounded-xl bg-slate-50 p-4"
                >
                  <p className="font-semibold text-slate-800">
                    Room {index + 1}{room.roomType || room.type ? ` · ${room.roomType || room.type}` : ""}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    {[
                      room.adult && `${room.adult} adults`,
                      room.childBed && `${room.childBed} children (with bed)`,
                      room.childNoBed &&
                        `${room.childNoBed} children (without bed)`,
                      room.infant && `${room.infant} infants`,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Guest count not provided"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              No room breakdown was provided.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Traveller details
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Identity, room and travel preferences
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {travellers.length}{" "}
              {travellers.length === 1 ? "person" : "people"}
            </span>
          </div>
          {travellers.length ? (
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {travellers.map((traveller, index) => {
                const name =
                  traveller.name ||
                  [traveller.firstName, traveller.lastName]
                    .filter(Boolean)
                    .join(" ") ||
                  `Traveller ${index + 1}`;
                const idNumber = traveller.idNumber || traveller.passport || "";
                const idType =
                  traveller.idType || (traveller.passport ? "Passport" : "ID");
                const age =
                  traveller.age ??
                  (traveller.dob && booking.departureDate
                    ? Math.floor(
                        (new Date(booking.departureDate) -
                          new Date(traveller.dob)) /
                          31557600000,
                      )
                    : null);
                return (
                  <li
                    key={`${booking.id}-traveller-${index}`}
                    className="overflow-hidden rounded-2xl border border-slate-200"
                  >
                    <div className="h-1.5 bg-gradient-to-r from-violet-600 to-violet-500" />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {traveller.title ? `${traveller.title} ` : ""}
                            {name}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {[
                              traveller.gender,
                              age !== null && age >= 0 ? `${age} yrs` : "",
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Personal details"}
                          </p>
                        </div>
                        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">
                          #{index + 1}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {traveller.type && (
                          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                            {traveller.type}
                          </span>
                        )}
                        {traveller.room && (
                          <span className="flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-xs text-slate-600">
                            <BedDouble size={13} /> Room {traveller.room}
                          </span>
                        )}
                        {traveller.meal && (
                          <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-700">
                            <Utensils size={13} /> {traveller.meal}
                          </span>
                        )}
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-dashed border-slate-200 pt-3 text-xs">
                        {traveller.dob && (
                          <div>
                            <dt className="text-slate-400">Date of birth</dt>
                            <dd className="mt-0.5 text-slate-700">
                              {formatDate(traveller.dob)}
                            </dd>
                          </div>
                        )}
                        {traveller.nationality && (
                          <div>
                            <dt className="text-slate-400">Nationality</dt>
                            <dd className="mt-0.5 text-slate-700">
                              {traveller.nationality}
                            </dd>
                          </div>
                        )}
                        <div className="col-span-2 flex items-start gap-2">
                          <IdCard
                            size={15}
                            className="mt-0.5 shrink-0 text-slate-400"
                          />
                          <div>
                            <dt className="text-slate-400">
                              {idNumber ? idType : "Identification"}
                            </dt>
                            <dd className="break-all font-mono text-slate-700">
                              {idNumber || "Not provided"}
                            </dd>
                          </div>
                        </div>
                        {traveller.passportIssue && (
                          <div>
                            <dt className="text-slate-400">Passport issued</dt>
                            <dd className="mt-0.5 text-slate-700">
                              {formatDate(traveller.passportIssue)}
                            </dd>
                          </div>
                        )}
                        {traveller.passportExpiry && (
                          <div>
                            <dt className="text-slate-400">Passport expires</dt>
                            <dd className="mt-0.5 text-slate-700">
                              {formatDate(traveller.passportExpiry)}
                            </dd>
                          </div>
                        )}
                      </dl>
                      {traveller.special && (
                        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          Special request: {traveller.special}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              No traveller details were provided.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-slate-900">Booking Status History</h2>
          {Array.isArray(booking.statusHistory) && booking.statusHistory.length ? (
            <ol className="mt-4 space-y-4">
              {[...booking.statusHistory].reverse().map((item, index) => (
                <li key={`${item.at || index}-${index}`} className="relative border-l-2 border-violet-200 pl-5">
                  <span className="absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full bg-violet-600" />
                  <p className="text-sm font-semibold text-slate-900">
                    <span className="capitalize">{item.from || "—"}</span>
                    <span className="px-1 text-slate-400">→</span>
                    <span className="capitalize">{item.to || "—"}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{item.reason || "No reason recorded."}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.updatedBy || "Not recorded"} · {item.at ? new Date(item.at).toLocaleString("en-IN") : "Date unavailable"}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No status changes have been recorded.</p>
          )}
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="text-amber-700" size={20} />
              <h2 className="font-bold text-slate-900">Emergency contact</h2>
            </div>
            {emergency.name || emergency.mobile || emergency.phone ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Name</dt>
                  <dd className="mt-1 font-semibold text-slate-800">
                    {emergency.name || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Relation</dt>
                  <dd className="mt-1 font-semibold text-slate-800">
                    {emergency.relation || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Mobile</dt>
                  <dd className="mt-1 font-semibold text-slate-800">
                    {emergency.mobile || emergency.phone || "Not provided"}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                No emergency contact was provided.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-violet-100 bg-violet-50/70 p-5">
            <div>
              <p className="text-sm text-slate-600">Total booking amount</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {money(booking.amount)}
              </p>
              <dl className="mt-3 space-y-2 text-sm">
                <div><dt className="text-slate-500">Advance paid</dt><dd className="font-semibold text-slate-800">{money(booking.advancePaid)}</dd></div>
                <div><dt className="text-slate-500">Remaining amount</dt><dd className="font-semibold text-slate-800">{money(booking.balanceAmount)}</dd></div>
                <div><dt className="text-slate-500">Payment status</dt><dd className="font-semibold capitalize text-slate-800">{payment}</dd></div>
              </dl>
            </div>
            <IndianRupee size={30} className="text-violet-700" />
          </div>
        </section>

        {(reschedule || booking.proposedTravelDate || booking.status === "reschedule requested") && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-slate-900">Reschedule Details</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Current travel date</dt><dd>{formatDate(booking.departureDate)}</dd></div>
              <div><dt className="text-slate-500">Proposed travel date</dt><dd>{formatDate(booking.proposedTravelDate || reschedule?.proposedTravelDate)}</dd></div>
              <div><dt className="text-slate-500">Reason</dt><dd>{reschedule?.reason || booking.rescheduleReason || "Not recorded"}</dd></div>
              <div><dt className="text-slate-500">Request status</dt><dd className="capitalize">{booking.rescheduleStatus || (booking.status === "reschedule requested" ? "Pending customer response" : "Not available")}</dd></div>
            </dl>
          </section>
        )}
        {(cancellation || ["cancelled", "cancellation requested"].includes(booking.status)) && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-slate-900">Cancellation Details</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Reason</dt><dd>{cancellation?.reason || booking.cancellationReason || "Not recorded"}</dd></div>
              <div><dt className="text-slate-500">Approval status</dt><dd className="capitalize">{booking.cancellationStatus || (booking.status === "cancellation requested" ? "Pending admin review" : "Not available")}</dd></div>
              <div><dt className="text-slate-500">Refund status</dt><dd className="capitalize">{booking.refundStatus || "Not available"}</dd></div>
              <div><dt className="text-slate-500">Refund amount</dt><dd>{money(booking.refundAmount)}</dd></div>
            </dl>
          </section>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5 print:hidden">
          {["pending", "inquiry", "pending payment"].includes(booking.status) && (
            <p className="text-sm text-slate-600">Confirmation requires verified payment.</p>
          )}
          <BookingBack
            label="Cancel"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          />
        </div>
      </main>
    </div>
  );
}

export default function Bookings() {
  const cachedScope = currentVendorScope()?.id;
  const cachedBookings =
    bookingListCache?.vendorId === cachedScope ? bookingListCache.rows : null;
  const [bookings, setBookings] = useState(() => cachedBookings ?? []);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(() => !cachedBookings);
  const [tours, setTours] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");
  const [packageFilter, setPackageFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [statusModal, setStatusModal] = useState(null);
  const [statusReason, setStatusReason] = useState("");
  const [proposedDate, setProposedDate] = useState("");
  const [actionModal, setActionModal] = useState(null);
  const [actionReason, setActionReason] = useState("");
  const [actionRemarks, setActionRemarks] = useState("");
  const [actionDate, setActionDate] = useState("");
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [creatingInquiry] = useState(false);
  const [inquiryForm, setInquiryForm] = useState({ tour: "", customerName: "", customerEmail: "", customerPhone: "", destination: "", travelDate: "", travelers: 2, totalAmount: "", currency: "INR", notes: "" });

  useEffect(() => {
    let cancelled = false;

    async function loadBookingsAndTours() {
      try {
        const scope = currentVendorScope();
        if (!scope) throw new Error("Vendor profile unavailable.");
        const active = () => !cancelled && currentVendorScope()?.id === scope.id;
        const [rows, packages] = await Promise.all([
          scope.local ? getBookings() : readVendorPages(listVendorBookings, "bookings", active),
          loadVendorCatalog().catch(() => null),
        ]);
        if (!active()) return;
        const demoRows = rows.length === 0 ? (customerDemo(scope.id)?.bookings || []) : [];
        const overrides = readDemoBookingOverrides()[scope.id] || {};
        for (const demo of demoRows) {
          const override = overrides[demo.id];
          if (override) Object.assign(demo, override);
        }
        const sourceRows = rows.length ? rows : demoRows;
        const unique = new Map(sourceRows.filter((row) => rows.length ? ownedBooking(row, scope) : true).map((row) => [bookingIdOf(row), row]));
        const mapped = [...unique.values()].map(scope.local ? toVendorBooking : mapApiBookingToVendorBooking);
        setBookings(mapped);
        bookingListCache = { vendorId: scope.id, rows: mapped };
        setTours((packages || []).filter((item) => item.status === "Published"));
        setLoadError(packages ? "" : "Unable to load package options for booking inquiries.");
      } catch (error) {
        if (!cancelled) {
          setLoadError(error.message || "Unable to load bookings.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadBookingsAndTours();
    const refresh = () => { if (!document.hidden) setRevision((value) => value + 1); };
    const events = ["focus", "storage", "bookings:updated"];
    events.forEach((event) => window.addEventListener(event, refresh));
    const timer = window.setInterval(refresh, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      events.forEach((event) => window.removeEventListener(event, refresh));
    };
  }, [revision]);

  const stats = useMemo(() => {
    const activeBookings = bookings.filter(
      (booking) => booking.status !== "cancelled",
    );

    return {
      total: bookings.length,
      confirmed: bookings.filter((b) => b.status === "confirmed").length,
      pending: bookings.filter(
        (b) => b.status === "pending" || b.status === "inquiry",
      ).length,
      onHold: bookings.filter((b) => b.status === "on_hold" || b.status === "on hold").length,
      completed: bookings.filter((b) => b.status === "completed").length,
      cancelled: bookings.filter((b) => b.status === "cancelled").length,
      travelers: activeBookings.reduce((sum, b) => sum + b.travelers, 0),
      revenue: bookings
        .filter((b) => b.status === "confirmed" || b.status === "completed")
        .reduce((sum, b) => sum + b.amount, 0),
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const query = search.trim().toLowerCase();

    return bookings.filter((booking) => {
      const matchesSearch =
        !query ||
        [
          booking.id,
          booking.customer,
          booking.email,
          booking.packageName,
          booking.destination,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(query),
        );

      const normalizedBookingStatus = String(booking.status || "").toLowerCase().replaceAll(" ", "_");
      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "pending_payment" && ["pending", "inquiry"].includes(normalizedBookingStatus)) ||
        normalizedBookingStatus === statusFilter;

      const matchesPackage = packageFilter === "All" || booking.packageName === packageFilter;
      const paymentStatus = String(booking.paymentStatus || (booking.amount ? "pending" : "paid")).toLowerCase();
      const matchesPayment = paymentFilter === "All" || (paymentFilter === "partially" ? paymentStatus === "partially paid" : paymentStatus === paymentFilter.toLowerCase());
      const bookingDate = String(booking.bookedOn || "").slice(0, 10);
      const matchesFrom = !fromDate || (bookingDate && bookingDate >= fromDate);
      const matchesTo = !toDate || (bookingDate && bookingDate <= toDate);
      const matchesDate = !dateFilter || booking.departureDate === dateFilter;

      return matchesSearch && matchesStatus && matchesPackage && matchesPayment && matchesFrom && matchesTo && matchesDate;
    });
  }, [bookings, search, statusFilter, packageFilter, paymentFilter, fromDate, toDate, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / pageSize));

  const displayedPage = Math.min(currentPage, totalPages);
  const pageBookings = filteredBookings.slice(
    (displayedPage - 1) * pageSize,
    displayedPage * pageSize,
  );

  const handleBookingStatusChange = async (bookingId, status) => {
    try {
      const updated = await changeBooking(bookings.find((item) => item.id === bookingId), status);
      setBookings((rows) => rows.map((row) => row.id === bookingId ? updated : row));
      toast.success("Booking status updated.");
    } catch (error) {
      toast.error(error.message || "Unable to update booking status.");
    }
  };

  const persistOperationalChange = async (booking, nextStatus, reason, extra = {}) => {
    const scope = currentVendorScope();
    if (!scope) throw new Error("Vendor profile unavailable.");
    if (!vendorTransitions(booking.status).includes(nextStatus)) throw new Error("Invalid booking status transition.");
    if (!scopeLocalOrDemo(booking)) {
      const updated = await changeBooking(booking, nextStatus, reason, extra);
      setBookings((rows) => rows.map((row) => row.id === booking.id ? updated : row));
      return;
    }
    const at = new Date().toISOString();
    const entry = {
      from: booking.status,
      to: nextStatus,
      reason: reason.trim(),
      updatedBy: "Vendor",
      at,
      ...extra,
    };
    const updated = {
      ...booking,
      status: nextStatus,
      statusHistory: [...(booking.statusHistory || []), entry],
      updatedAt: at,
      ...extra,
    };

    if (booking.isDemo) {
      const all = readDemoBookingOverrides();
      all[scope.id] = { ...(all[scope.id] || {}), [booking.id]: {
        status: nextStatus,
        statusHistory: [...(booking.statusHistory || []), entry],
        updatedAt: at,
        ...extra,
      } };
      saveDemoBookingOverrides(all);
    } else if (scope.local) {
      updateBooking(booking.id, {
        status: nextStatus,
        statusHistory: [...(booking.statusHistory || []), entry],
        updatedAt: at,
        ...extra,
      });
    }

    setBookings((rows) => {
      const next = rows.map((row) => row.id === booking.id ? mapApiBookingToVendorBooking(updated) : row);
      bookingListCache = { vendorId: scope.id, rows: next };
      return next;
    });
    addVendorNotification("Booking status updated", `${booking.id} changed from ${booking.status} to ${nextStatus}.`, booking.id);
    window.dispatchEvent(new Event("bookings:updated"));
  };

  const exportBookings = () => {
    const headers = [
      "Booking ID",
      "Customer",
      "Email",
      "Package",
      "Destination",
      "Departure Date",
      "Travelers",
      "Amount",
      "Booking Status",
    ];

    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = filteredBookings.map((booking) => [
      booking.id,
      booking.customer,
      booking.email,
      booking.packageName,
      booking.destination,
      booking.departureDate,
      booking.travelers,
      booking.amount,
      booking.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "safar2you-bookings.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setDateFilter("");
    setPackageFilter("All");
    setPaymentFilter("All");
    setFromDate("");
    setToDate("");
    setCurrentPage(1);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-slate-500">Vendor Portal / Operations</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Bookings
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Review reservations created by customers and manage their booking
            status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportBookings}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>
      </div>

      {loadError && <SalesError error={loadError} retry={() => setRevision((value) => value + 1)} />}
      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Total Bookings"
          value={stats.total}
          description="All recorded reservations"
          icon={Ticket}
          color="bg-blue-50 text-blue-600"
        />
        <StatCard
          title="Confirmed"
          value={stats.confirmed}
          description="Successfully confirmed trips"
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          title="On Hold"
          value={stats.onHold}
          description="Operational hold"
          icon={Clock3}
          color="bg-amber-50 text-amber-600"
        />
        <StatCard
          title="Completed"
          value={stats.completed}
          description="Finished trips"
          icon={CheckCircle2}
          color="bg-blue-50 text-blue-600"
        />
        <StatCard
          title="Cancelled"
          value={stats.cancelled}
          description="Cancelled bookings"
          icon={XCircle}
          color="bg-rose-50 text-rose-600"
        />
        <StatCard
          title="Confirmed Booking Value"
          value={formatCurrency(stats.revenue)}
          description={`${stats.travelers} travellers on active bookings`}
          icon={IndianRupee}
          color="bg-violet-50 text-violet-700"
        />
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={17} className="text-violet-700" />
          <h2 className="font-semibold text-slate-900">Filter bookings</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="relative xl:col-span-2">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search ID, customer, package..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-violet-500"
            aria-label="Filter by booking status"
          >
            <option value="All">All booking statuses</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="on_hold">On Hold</option>
            <option value="reschedule_requested">Reschedule Requested</option>
            <option value="cancellation_requested">Cancellation Requested</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={packageFilter} onChange={(event) => { setPackageFilter(event.target.value); setCurrentPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
            <option value="All">All packages</option>
            {[...new Set(bookings.map((booking) => booking.packageName).filter(Boolean))].sort().map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <select value={paymentFilter} onChange={(event) => { setPaymentFilter(event.target.value); setCurrentPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
            <option value="All">All payment statuses</option>
            <option value="paid">Paid</option>
            <option value="partially">Partially paid</option>
            <option value="pending">Pending</option>
          </select>
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 xl:col-span-2">
            <input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setCurrentPage(1); }} aria-label="From booking date" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700" />
            <input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setCurrentPage(1); }} aria-label="To booking date" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Showing {filteredBookings.length} of {bookings.length} bookings
          </p>

          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-semibold text-violet-700 hover:text-violet-800"
          >
            Clear filters
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-slate-200" aria-label="Booking categories">
        {[
          ["All", "All Bookings"],
          ["confirmed", "Confirmed"],
          ["on_hold", "On Hold"],
          ["completed", "Completed"],
          ["cancelled", "Cancelled"],
        ].map(([value, label]) => (
          <button key={value} type="button" onClick={() => { setStatusFilter(value); setPaymentFilter("All"); setCurrentPage(1); }}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold ${statusFilter === value ? "border-violet-700 text-violet-700" : "border-transparent text-slate-500 hover:text-violet-700"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Booking table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-bold text-slate-900">All Reservations</h2>
            <p className="mt-1 text-xs text-slate-500">
              Review customers and upcoming departures.
            </p>
          </div>

          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
            {filteredBookings.length} results
          </span>
        </div>

        {loading ? <p className="p-6 text-sm text-slate-500" role="status">Loading bookings…</p> :
          pageBookings.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-16 text-center">
            <div className="rounded-2xl bg-slate-100 p-4">
              <Search size={25} className="text-slate-400" />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              No bookings found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80">
                    {[
                      "Booking / Customer",
                      "Package",
                      "Departure",
                      "Guests",
                      "Amount",
                      "Payment Status",
                      "Booking Status",
                      "Action",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-2.5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 first:pl-4 last:pr-4"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {pageBookings.map((booking) => (
                    <tr
                      key={booking.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-2.5 py-3 pl-4">
                        <p className="text-sm font-semibold text-slate-900">
                          {booking.customer}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {booking.id}
                          {booking.isDemo && (
                            <span className="ml-1 rounded-full bg-sky-50 px-2 py-0.5 font-medium text-sky-700">
                              Sample
                            </span>
                          )}
                        </p>
                      </td>

                      <td className="max-w-[180px] px-2.5 py-3">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {booking.packageName}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin size={12} />
                          {booking.destination}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-2.5 py-3">
                        <p className="text-sm font-medium text-slate-800">
                          {formatDate(booking.departureDate)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Booked {formatDate(booking.bookedOn)}
                        </p>
                      </td>

                      <td className="px-2.5 py-3">
                        <span className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                          <Users size={15} className="text-slate-400" />
                          {booking.travelers}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-2.5 py-3 text-sm font-semibold text-slate-900">
                        {formatCurrency(booking.amount)}
                      </td>
                      <td className="px-2.5 py-3">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${booking.paymentStatus === "paid" ? "bg-green-50 text-green-700" : booking.paymentStatus === "partially paid" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>
                          {booking.paymentStatus}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        {["confirmed", "on hold"].includes(booking.status) ? (
                          <select
                            value={booking.status}
                            aria-label={`Booking status for ${booking.id}`}
                            onChange={(event) => {
                              const next = event.target.value;
                              if (next === 'reschedule requested') {
                                setActionModal({ mode: 'reschedule', booking });
                                setActionReason('');
                                setActionDate('');
                              } else if (next === 'cancellation requested') {
                                setActionModal({ mode: 'cancel', booking });
                                setActionReason('');
                                setActionRemarks('');
                              } else if (next !== booking.status) {
                                setStatusModal({ ...booking, nextStatus: next });
                                setStatusReason('');
                              }
                            }}
                            className={`h-8 w-[120px] rounded-md border-0 px-2 py-1 text-xs font-medium capitalize outline-none ring-1 ring-inset focus:outline-none focus:ring-1 cursor-pointer ${statusStyles[booking.status] || 'bg-slate-50 text-slate-600 ring-slate-200'}`}
                          >
                            <option value={booking.status}>{booking.status.replace(/\b\w/g, (char) => char.toUpperCase())}</option>
                            {booking.status === 'confirmed' && <option value="on hold">On Hold</option>}
                            {booking.status === 'on hold' && <option value="confirmed">Confirmed</option>}
                            {['confirmed', 'on hold'].includes(booking.status) && (
                              <>
                                <option value="reschedule requested">Reschedule Requested</option>
                                <option value="cancellation requested">Cancellation Requested</option>
                              </>
                            )}
                          </select>
                        ) : (
                          <StatusBadge status={booking.status} />
                        )}
                      </td>
                      <td className="px-2.5 py-3 pr-4 text-center">
                        <Link
                          to={`/vendor/bookings/${encodeURIComponent(booking.id)}`}
                          title="View booking"
                          aria-label={`View booking ${booking.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                        >
                          <Eye size={16} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <p className="text-sm text-slate-500">
                  Showing {(displayedPage - 1) * pageSize + 1}–
                  {Math.min(displayedPage * pageSize, filteredBookings.length)}{" "}
                  of {filteredBookings.length}
                </p>

                <label className="flex items-center gap-2 text-sm text-slate-500">
                  Rows per page
                  <select
                    value={pageSize}
                    onChange={(event) => {
                      setPageSize(Number(event.target.value));
                      setCurrentPage(1);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 outline-none focus:border-violet-500"
                  >
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <nav
                className="flex flex-wrap items-center gap-1.5"
                aria-label="Pagination"
              >
                <button
                  type="button"
                  disabled={displayedPage === 1}
                  onClick={() => setCurrentPage(displayedPage - 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>

                {getPageNumbers(displayedPage, totalPages).map((page, index) =>
                  page === "..." ? (
                    <span
                      key={`dots-${index}`}
                      className="px-2 text-sm text-slate-400"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      aria-current={page === displayedPage ? "page" : undefined}
                      className={`min-w-9 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        page === displayedPage
                          ? "border-violet-600 bg-violet-600 text-white"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {page}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  disabled={displayedPage === totalPages}
                  onClick={() => setCurrentPage(displayedPage + 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>
              </nav>
            </div>
          </>
        )}
      </div>
      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="booking-status-title">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="booking-status-title" className="text-lg font-bold text-slate-900">Update Booking Status</h2>
            <dl className="mt-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <div><dt className="text-xs text-slate-500">Booking ID</dt><dd className="font-semibold">{statusModal.id}</dd></div>
              <div><dt className="text-xs text-slate-500">Customer Name</dt><dd className="font-semibold">{statusModal.customer}</dd></div>
              <div><dt className="text-xs text-slate-500">Current Booking Status</dt><dd className="capitalize">{statusModal.status}</dd></div>
            </dl>
            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-slate-700">New status</label>
              <select
                id="booking-next-status"
                defaultValue={statusModal.nextStatus === "on hold" ? "On Hold" : statusModal.nextStatus === "confirmed" ? "Confirmed" : ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="" disabled>Select next status</option>
                {(statusModal.status === "confirmed"
                  ? ["On Hold"]
                  : statusModal.status === "on hold"
                    ? ["Confirmed"]
                    : []).map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </div>
            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-slate-700">Reason / remarks</label>
              <textarea value={statusReason} onChange={(event) => setStatusReason(event.target.value)} rows={3} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Add an operational reason" />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setStatusModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="button" onClick={async () => {
                const next = document.getElementById("booking-next-status")?.value;
                if (!next) { toast.error("Select a valid next status."); return; }
                if (!statusReason.trim()) {
                  toast.error("Reason or remarks are required.");
                  return;
                }
                const normalized = next.toLowerCase();
                try {
                  await persistOperationalChange(statusModal, normalized, statusReason);
                  toast.success("Booking status updated.");
                  setStatusModal(null);
                } catch (error) {
                  toast.error(error.message || "Unable to update booking status.");
                }
              }} className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white">Update status</button>
            </div>
          </div>
        </div>
      )}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              {actionModal.mode === "reschedule" ? "Request Reschedule" : "Request Cancellation"}
            </h2>
            <dl className="mt-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <div><dt className="text-xs text-slate-500">Booking ID</dt><dd className="font-semibold">{actionModal.booking.id}</dd></div>
              {actionModal.mode === "cancel" && <div><dt className="text-xs text-slate-500">Customer Name</dt><dd>{actionModal.booking.customer}</dd></div>}
              <div><dt className="text-xs text-slate-500">Package Name</dt><dd>{actionModal.booking.packageName}</dd></div>
              {actionModal.mode === "reschedule" && <div><dt className="text-xs text-slate-500">Current Travel Date</dt><dd>{formatDate(actionModal.booking.departureDate)}</dd></div>}
            </dl>
            {actionModal.mode === "reschedule" ? (
              <>
                <div className="mt-4">
                  <label className="mb-1 block text-sm font-medium text-slate-700">Proposed Travel Date *</label>
                  <input type="date" value={actionDate} onChange={(event) => setActionDate(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
                </div>
                <div className="mt-4">
                  <label className="mb-1 block text-sm font-medium text-slate-700">Reschedule Reason *</label>
                  <textarea value={actionReason} onChange={(event) => setActionReason(event.target.value)} rows={3} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </>
            ) : (
              <>
                <div className="mt-4">
                  <label className="mb-1 block text-sm font-medium text-slate-700">Cancellation Reason *</label>
                  <textarea value={actionReason} onChange={(event) => setActionReason(event.target.value)} rows={3} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div className="mt-4">
                  <label className="mb-1 block text-sm font-medium text-slate-700">Additional Remarks</label>
                  <textarea value={actionRemarks} onChange={(event) => setActionRemarks(event.target.value)} rows={2} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setActionModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="button" onClick={async () => {
                try {
                if (!actionReason.trim()) {
                  toast.error(actionModal.mode === "reschedule" ? "Reschedule reason is required." : "Cancellation reason is required.");
                  return;
                }
                if (actionModal.mode === "reschedule") {
                  if (!actionDate) { toast.error("Proposed travel date is required."); return; }
                  if (actionDate < new Date().toISOString().slice(0, 10)) { toast.error("Proposed travel date cannot be in the past."); return; }
                  const pkg = tours.find((item) => (item.title || item.name) === actionModal.booking.packageName);
                  const departureCatalog = pkg?.departures && typeof pkg.departures === "object" ? pkg.departures : null;
                  if (departureCatalog && Object.keys(departureCatalog).length && !departureCatalog[actionDate]) {
                    toast.error("The proposed date is unavailable for this package.");
                    return;
                  }
                  await persistOperationalChange(actionModal.booking, "reschedule requested", actionReason, { proposedTravelDate: actionDate });
                  if (scopeLocalOrDemo(actionModal.booking)) addVendorNotification("Reschedule request submitted", `${actionModal.booking.id} requested rescheduling to ${formatDate(actionDate)}.`, actionModal.booking.id);
                  toast.success("Reschedule request submitted.");
                } else {
                  if (actionModal.booking.status === "cancellation requested") {
                    toast.error("A cancellation request is already pending.");
                    return;
                  }
                  await persistOperationalChange(actionModal.booking, "cancellation requested", [actionReason.trim(), actionRemarks.trim()].filter(Boolean).join(" — "), { cancellationRemarks: actionRemarks.trim() });
                  if (scopeLocalOrDemo(actionModal.booking)) addVendorNotification("Cancellation request submitted", `${actionModal.booking.id} has a pending cancellation request.`, actionModal.booking.id);
                  toast.success("Cancellation request submitted.");
                }
                setActionModal(null);
                } catch (error) { toast.error(error.message || "Unable to submit request."); }
              }} className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white">
                {actionModal.mode === "reschedule" ? "Submit Request" : "Submit Request"}
              </button>
            </div>
          </div>
        </div>
      )}
      {inquiryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Create Booking Inquiry
              </h2>
              <button
                type="button"
                onClick={() => setInquiryOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <form onSubmit={(event) => event.preventDefault()} className="space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Tour
                </label>
                <select
                  required
                  value={inquiryForm.tour}
                  onChange={(e) => {
                    const selectedTour = tours.find(
                      (t) => String(t._id || t.id) === e.target.value,
                    );
                    setInquiryForm((prev) => ({
                      ...prev,
                      tour: e.target.value,
                      destination:
                        selectedTour?.destination || prev.destination,
                      totalAmount:
                        selectedTour?.pricePerPerson && prev.travelers
                          ? String(
                              Number(selectedTour.pricePerPerson) *
                                Number(prev.travelers),
                            )
                          : prev.totalAmount,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                >
                  <option value="">Select a tour</option>
                  {tours.map((t) => (
                    <option key={t._id || t.id} value={t._id || t.id}>
                      {t.title || t.name} ({t.destination})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Customer Name
                  </label>
                  <input
                    required
                    value={inquiryForm.customerName}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, customerName: e.target.value }))
                    }
                    placeholder="Neha Sharma"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Customer Email
                  </label>
                  <input
                    required
                    type="email"
                    value={inquiryForm.customerEmail}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, customerEmail: e.target.value }))
                    }
                    placeholder="neha@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Customer Phone
                  </label>
                  <input
                    required
                    value={inquiryForm.customerPhone}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, customerPhone: e.target.value }))
                    }
                    placeholder="+919876543210"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Destination
                  </label>
                  <input
                    required
                    value={inquiryForm.destination}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, destination: e.target.value }))
                    }
                    placeholder="Manali"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Travel Date
                  </label>
                  <input
                    required
                    type="date"
                    value={inquiryForm.travelDate}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, travelDate: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Travelers
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={inquiryForm.travelers}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, travelers: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Total Amount (INR)
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={inquiryForm.totalAmount}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, totalAmount: e.target.value }))
                    }
                    placeholder="24000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Notes
                  </label>
                  <input
                    value={inquiryForm.notes}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="Vegetarian meals"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInquiryOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingInquiry}
                  className="rounded-xl bg-violet-700 px-4 py-2 font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                >
                  {creatingInquiry ? "Creating..." : "Create Inquiry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function BookingDetailsPage() {
  const { bookingId } = useParams();
  const { state } = useLocation();
  const customerId = state?.fromCustomer && state.customerId;
  const scope = currentVendorScope();
  const sample = scope ? (customerDemo(scope.id)?.bookings || []).find(row => bookingIdOf(row) === bookingId) : null;
  const preview = sample ? { ...sample, ...demoDetail(bookingId, "bookings"), ...(readDemoBookingOverrides()[scope.id]?.[bookingId] || {}) } : null;
  if (preview && (!customerId || preview.customerId === customerId)) {
    return <BookingDetailsPageContent booking={mapApiBookingToVendorBooking(preview)} />;
  }
  return <BookingDetails key={JSON.stringify([bookingId, customerId, scope?.id])}
    bookingId={bookingId} customerId={customerId} local={scope?.local} />;
}

function BookingDetails({ bookingId, customerId, local }) {
  const [booking, setBooking] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadBooking() {
      try {
        const scope = currentVendorScope();
        if (!scope || !recordId(bookingId)) throw new Error("Invalid booking ID.");
        const result = local
          ? getBookings().find((row) => bookingIdOf(row) === bookingId && belongsToVendor(row, scope))
          : await getVendorBookingById(bookingId);
        if (cancelled) return;
        const raw = local ? result : result?.data?.booking || result?.data || result?.booking || result;
        const valid = ownedBooking(raw, scope) && currentVendorScope()?.id === scope.id &&
          bookingIdOf(raw) === bookingId && (!customerId || customerIdOf(raw) === customerId);
        setBooking(valid ? (local ? toVendorBooking(raw) : mapApiBookingToVendorBooking(raw)) : null);
        setLoadError("");
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error.message || "Unable to load this booking.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadBooking();
    return () => {
      cancelled = true;
    };
  }, [bookingId, customerId, local]);

  const updateStatus = async (id, status) => {
    try {
      if (id !== booking.id) return;
      setBooking(await changeBooking(booking, status));
      toast.success(`Booking ${status}.`);
    } catch (error) {
      toast.error(error.message || "Unable to update booking. Please try again.");
    }
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl border border-rose-200 bg-rose-50 p-6">
        <p role="alert" className="text-sm text-rose-700">
          {loadError}
        </p>
        <BookingBack className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading booking details…
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">Booking not found</h1>
        <p className="mt-2 text-sm text-slate-500">
          This booking may have been removed or is not available in this
          browser.
        </p>
        <BookingBack className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white" />
      </div>
    );
  }

  return (
    <BookingDetailsPageContent
      booking={booking}
      onStatusChange={local ? null : updateStatus}
    />
  );
}
