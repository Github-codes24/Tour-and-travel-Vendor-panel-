import { useEffect, useRef, useState } from "react";
import {
  updateVendorProfile,
} from "../../services/vendorAuthService";
import { getVendorProfile, updateStoredVendorProfile } from "../../utils/vendorAuthStorage";
import { StatusBadge } from "../../components/vendor/ui";
import { getBookings } from "../../utils/bookingStorage";
import { todayKey, toDateKey } from "../../utils/dateUtils";
import { buildTrips, formatDate } from "../../utils/tripData";
import { Link } from "react-router-dom";
import {
  Building2, Phone, MapPin, FileText, ScrollText, Images, Pencil, Save,
  X, Camera, CheckCircle2, AlertCircle, Plus, ChevronRight, CalendarDays,
  Lock, Headphones, Bell, CalendarCheck, Landmark, Loader2, ShieldCheck,
  CircleOff, RotateCcw,
  ChevronLeft, Upload,
} from "lucide-react";

const closureReasons = [
  "Business Discontinued", "Switching Platform", "Financial Reasons",
  "Temporary Business Closure", "Other",
];

function ProfileSectionHeader({ tab, editing, onEdit, onCancel, onSave, saving, canSave = true }) {
  const Icon = tab.icon;
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
      <div className="flex min-w-[min(100%,12rem)] flex-1 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
          <Icon size={20} />
        </span>
        <div>
          <h3 className="text-base font-bold text-slate-900">{tab.title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{tab.description}</p>
        </div>
      </div>
      {editing ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onCancel} disabled={saving} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            Cancel
          </button>
          <button type="button" onClick={onSave} disabled={saving || !canSave} className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
            <Save size={14} />{saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      ) : onEdit && (
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-2 rounded-xl border border-violet-600 bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-50">
          <Pencil size={14} />Edit
        </button>
      )}
    </div>
  );
}

const normalizeStatus = (value) => String(value || "").trim().toLowerCase().replace(/[_-]+/g, " ");

function readClosureActivity() {
  try {
    const bookings = getBookings();
    const today = todayKey();
    const trips = buildTrips();
    const legacyTrips = JSON.parse(localStorage.getItem("tour_vendor_trips") || "[]");
    const allTrips = [...trips, ...legacyTrips.filter((item) => !trips.some((trip) => trip.id === item.id))];
    return {
      bookings: bookings.filter((item) => {
        const date = toDateKey(item.travelDate || item.departureDate || item.date);
        return ["pending", "confirmed"].includes(normalizeStatus(item.status)) && (!date || date >= today);
      }).length,
      trips: allTrips.filter((item) => ["in progress", "ongoing"].includes(normalizeStatus(item.status))).length,
      refunds: bookings.filter((item) =>
        ["pending", "refund pending", "processing"].includes(normalizeStatus(item.refundStatus || item.refund_status)),
      ).length,
      settlements: bookings.filter((item) =>
        ["pending", "processing"].includes(normalizeStatus(item.settlementStatus || item.settlement_status)),
      ).length,
    };
  } catch {
    return null;
  }
}

function readClosureRequest(storageKey) {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "null");
  } catch {
    return null;
  }
}

function AccountClosure({ tab, setToast }) {
  const profile = getVendorProfile();
  const identity = profile?.id || profile?.vendorId || profile?.vendor_id || profile?.email || profile?._id || "local-vendor";
  const storageKey = `vendor_closure_request:${identity}`;
  const [request, setRequest] = useState(() => readClosureRequest(storageKey));
  const [draft, setDraft] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [activity, setActivity] = useState(readClosureActivity);

  useEffect(() => {
    const refresh = (event) => {
      if (event.type === "storage" && (event.key === storageKey || event.key === null)) {
        setRequest(readClosureRequest(storageKey));
        setDraft(null);
        setConfirmed(false);
      }
      setActivity(readClosureActivity());
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [storageKey]);

  const status = normalizeStatus(
    profile?.accountStatus || profile?.account_status || profile?.account?.status ||
    profile?.approvalStatus || profile?.approval_status || profile?.status || "Active",
  );
  const accountStatus = status.replace(/\b\w/g, (letter) => letter.toUpperCase());
  const requested = ["closure requested", "closure pending"].includes(status);
  const hasRequest = request && request.status !== "Draft";
  const pending = requested || request?.status === "Pending Admin Review";
  const canEdit = !requested && (!hasRequest || (pending && !request.backendSubmitted));
  const editing = canEdit && Boolean(draft);
  const data = editing ? draft : request || {};
  const metrics = [
    { label: "Upcoming Bookings", count: activity?.bookings, icon: CalendarCheck },
    { label: "Ongoing Trips", count: activity?.trips, icon: MapPin },
    { label: "Pending Refunds", count: activity?.refunds, icon: RotateCcw },
    { label: "Pending Settlements", count: activity?.settlements, icon: Landmark },
  ];
  const outstanding = metrics.filter(({ count }) => count > 0).map(({ count, label }) =>
    `${count} ${(count === 1 ? label.slice(0, -1) : label).toLowerCase()}`,
  );
  const eligible = Boolean(activity) && !outstanding.length && !pending;
  const eligibility = pending ? "Pending Review" : !activity ? "Unavailable" : eligible ? "Eligible" : "Not Eligible";

  const edit = () => {
    setDraft({ reason: request?.reason || "", remarks: request?.remarks || "" });
    setConfirmed(false);
  };

  const change = (name, value) => {
    setDraft((previous) => ({ ...previous, [name]: value }));
    setConfirmed(false);
  };

  const save = (submit = false) => {
    if (!canEdit || !data.reason) return;
    if (submit) {
      if (!eligible || hasRequest || !confirmed) return;
      const latest = readClosureActivity();
      setActivity(latest);
      if (!latest || Object.values(latest).some(Boolean)) return;
    }
    const next = {
      ...(request || { status: "Draft" }),
      reason: data.reason,
      remarks: data.remarks?.trim() || "",
      ...(submit && {
        id: `CLR-${Date.now().toString().slice(-6)}`,
        date: todayKey(),
        status: "Pending Admin Review",
        adminRemarks: "Awaiting admin review.",
        backendSubmitted: false,
      }),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setToast({ type: "error", message: "Could not save your closure details in this browser." });
      return;
    }
    setRequest(next);
    setDraft(null);
    setConfirmed(false);
    setToast({ type: "success", message: next.status === "Draft" ? "Closure draft saved." : "Closure request saved locally." });
    if (submit) {
      window.dispatchEvent(new CustomEvent("vendor-account-closure-requested", { detail: next }));
    }
  };

  const fields = { data, editing, errors: {}, onChange: change };
  const statusRow = "flex flex-wrap items-center justify-between gap-2 px-3 py-3 @min-[19rem]:flex-col @min-[19rem]:items-start @min-[35rem]:flex-row @min-[35rem]:items-center @min-[35rem]:px-5 @min-[35rem]:py-4";
  return (
    <>
      <ProfileSectionHeader
        tab={tab}
        editing={editing}
        onEdit={canEdit ? edit : null}
        onCancel={() => { setDraft(null); setConfirmed(false); }}
        onSave={() => save()}
        canSave={Boolean(data.reason)}
      />
      <div className="@container space-y-5">
        <dl className="grid divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 @min-[19rem]:grid-cols-2 @min-[19rem]:divide-x @min-[19rem]:divide-y-0">
          <div className={statusRow}>
            <dt className="text-sm font-medium text-slate-700">Account Status</dt>
            <dd><StatusBadge status={accountStatus} tone={status === "active" ? "green" : undefined} /></dd>
          </div>
          <div className={statusRow}>
            <dt className="text-sm font-medium text-slate-700">Closure Eligibility</dt>
            <dd><StatusBadge status={eligibility} tone={pending || !activity ? "amber" : eligible ? "green" : "red"} /></dd>
          </div>
        </dl>
        <dl className="grid gap-3 @min-[30rem]:grid-cols-2">
          {metrics.map(({ label, count, icon: Icon }) => (
            <div key={label} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
              <dt className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                  <Icon size={18} />
                </span>
                {label}
              </dt>
              <dd className={`text-lg font-bold tabular-nums ${count ? "text-amber-700" : "text-slate-900"}`}>{count ?? "—"}</dd>
            </div>
          ))}
        </dl>

        {!hasRequest && (
          <Notice tone={eligible || pending ? "info" : "warning"} icon={pending ? CalendarDays : eligible ? CheckCircle2 : AlertCircle}>
            {pending ? "Your closure request is awaiting admin review."
              : !activity ? "We couldn’t check your bookings and trips. Refresh the page to try again."
              : eligible ? "There are no outstanding bookings, trips, refunds or settlements."
              : `Resolve ${new Intl.ListFormat("en-IN").format(outstanding)} before requesting account closure.`}
          </Notice>
        )}

        {hasRequest && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-slate-900">Closure request {request.id}</h4>
              <StatusBadge status={request.status} tone={pending ? "amber" : undefined} />
            </div>
            <p>Requested on {formatDate(request.date)}</p>
            {request.adminRemarks && (!pending || request.backendSubmitted) && (
              <div>
                <p className="font-medium">Admin remarks</p>
                <p>{request.adminRemarks}</p>
              </div>
            )}
            {!request.backendSubmitted && pending && (
              <p className="text-xs text-amber-800">This request is saved in this browser only. It has not been sent to an admin.</p>
            )}
          </div>
        )}

        {(canEdit || hasRequest) && (
          <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 [overflow-wrap:anywhere]">
            <Field {...fields} label="Closure Reason" name="reason" type="select" options={closureReasons} required={editing} />
            <Field {...fields} label="Additional Remarks" name="remarks" type="textarea" placeholder="Add any remarks for the admin review" />
          </div>
        )}

        {!hasRequest && !pending && (
          <div className="space-y-4">
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input type="checkbox" checked={confirmed} disabled={!eligible || !data.reason}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-violet-700" />
              <span>I confirm that I want to request account closure.</span>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">Requests are saved in this browser only.</p>
              <button type="button" disabled={!eligible || !data.reason || !confirmed} onClick={() => save(true)}
                className="w-full rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50 @min-[26rem]:w-auto">
                Submit Request
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const defaultSettings = {
  bookingsPaused: false,
  autoAccept: false,
  advancePercent: "30",
  minNoticeDays: "2",
  invoicePrefix: "SUN-",
  gstMode: "Inclusive of GST",
  invoiceSignature: "",
  invoiceNote: "Thank you for travelling with us.",
  notifications: {
    newBooking: { email: true, whatsapp: true, sms: false },
    payment: { email: true, whatsapp: false, sms: false },
    cancellation: { email: true, whatsapp: true, sms: false },
    payout: { email: true, whatsapp: false, sms: false },
  },
};

const defaultProfile = {
  logo: "",
  cover: "",
  name: "Sunrise Travels",
  tagline: "Explore • Discover • Travel",
  about: "We create unforgettable travel experiences with customized tour packages, group tours and adventure trips across India and beyond.",
  vendorType: "Agency",
  businessType: "Tour Operator",
  registrationNo: "TRV/2023/0456",
  establishedYear: "2023",
  yearsExperience: "3",
  website: "https://www.sunrisetravels.com",
  teamSize: "11-25",
  languages: ["Marathi", "Hindi", "English"],

  contactPerson: "Rahul Deshmukh",
  email: "contact@sunrisetravels.com",
  phone: "9876543210",
  whatsapp: "9876543210",
  supportHours: "9:00 AM - 7:00 PM",

  addressLine: "Plot 14, Dharampeth",
  city: "Nagpur",
  state: "Maharashtra",
  pincode: "440010",
  mapLink: "",
  destinations: ["Goa", "Himachal", "Kerala"],

  gst: "27ABCDE1234F1Z5",
  pan: "ABCDE1234F",
  tourismRegNo: "",

  accountHolder: "Sunrise Travels",
  bankName: "State Bank of India",
  accountNumber: "123456789012",
  confirmAccountNumber: "123456789012",
  ifsc: "SBIN0001234",
  upiId: "sunrisetravels@sbi",
  payoutCycle: "Weekly",

  verificationStatus: "Pending Verification",
  documents: {
    aadhaar: null,
    panCard: null,
    registration: null,
    gstCertificate: null,
    bankProof: null,
  },

  cancellationPolicy: "Free cancellation up to 15 days before departure. 50% refund between 14 and 7 days. No refund within 7 days of departure.",
  refundPolicy: "Eligible refunds are processed to the original payment method within 7 to 10 working days.",
  customerTerms: "",
  gallery: [],
  ...defaultSettings,
};

const businessTypes = [
  "Tour Operator", "Travel Agency", "Hotel / Resort",
  "Transport Provider", "Activity Provider",
];

const currentYear = new Date().getFullYear();
const years = Array.from({ length: currentYear - 1949 }, (_, i) =>
  String(currentYear - i)
);
const teamSizes = ["1-5", "6-10", "11-25", "26-50", "50+"];
const payoutCycles = ["Weekly", "Fortnightly", "Monthly"];
const gstModes = ["Inclusive of GST", "Exclusive of GST"];
const MAX_PHOTOS = 8;
const MAX_IMAGE_MB = 2;
const MAX_DOCUMENT_MB = 5;

const documentFields = [
  { name: "aadhaar", label: "Aadhaar Card", required: true },
  { name: "panCard", label: "PAN Card", required: true },
  { name: "registration", label: "Business Registration Proof", required: false },
  { name: "gstCertificate", label: "GST Certificate", required: false },
  { name: "bankProof", label: "Cancelled Cheque / Bank Proof", required: true },
];

const tabs = [
  { id: "general", label: "Business Info", icon: Building2, title: "Business Information", description: "Basic details about your travel business." },
  { id: "contact", label: "Contact Info", icon: Phone, title: "Contact Information", description: "Used by travellers and our team to reach your business." },
  { id: "address", label: "Location", icon: MapPin, title: "Location", description: "Your registered office and operating destinations." },
  { id: "gallery", label: "Gallery", icon: Images, title: "Gallery", description: "Photos of your team, office, vehicles and past trips." },
  { id: "legal", label: "Legal & Tax", icon: FileText, title: "Legal & Tax", description: "Registration details and invoice settings." },
  { id: "documents", label: "Documents", icon: ShieldCheck, title: "Documents & Verification", description: "Upload clear documents for business verification." },
  { id: "bank", label: "Bank & Payout", icon: Landmark, title: "Bank & Payout", description: "The account where your earnings are credited." },
  { id: "policies", label: "Policies", icon: ScrollText, title: "Policies", description: "Shown to travellers before they book." },
  { id: "bookings", label: "Bookings", icon: CalendarCheck, title: "Booking settings", description: "Control how travellers book and pay for packages." },
  { id: "notifications", label: "Notifications", icon: Bell, title: "Notification preferences", description: "Choose how you hear about bookings and payments." },
  { id: "closure", label: "Account Closure", icon: CircleOff, title: "Account Closure", description: "Review your eligibility and manage your closure request." },
];

const tabFields = {
  general: ["name", "vendorType", "businessType", "registrationNo", "establishedYear", "yearsExperience", "website", "about", "tagline", "teamSize", "languages"],
  contact: ["contactPerson", "email", "phone", "whatsapp", "supportHours"],
  address: ["addressLine", "city", "state", "pincode", "mapLink", "destinations"],
  gallery: ["gallery"],
  legal: ["gst", "pan", "tourismRegNo", "invoicePrefix", "gstMode", "invoiceSignature", "invoiceNote"],
  documents: ["documents"],
  bank: ["accountHolder", "bankName", "accountNumber", "confirmAccountNumber", "ifsc", "upiId", "payoutCycle"],
  policies: ["cancellationPolicy", "refundPolicy", "customerTerms"],
  bookings: ["bookingsPaused", "autoAccept", "advancePercent", "minNoticeDays"],
  notifications: ["notifications"],
  closure: [],
};

const policyRule = (value) =>
  value.trim() && value.trim().length < 20 ? "Enter at least 20 characters" : "";

const rules = {
  name: (v) => (!v.trim() ? "Business name is required" : ""),
  vendorType: (v) => (!v ? "Select a vendor type" : ""),
  about: (v) => (!v.trim() ? "Description is required" : v.trim().length < 30 ? "Enter at least 30 characters" : ""),
  businessType: (v) => (!v ? "Select a business type" : ""),
  registrationNo: (v) => (!v.trim() ? "Registration number is required" : ""),
  establishedYear: (v) => (!v ? "Select the year established" : !/^\d{4}$/.test(v) || +v < 1950 || +v > new Date().getFullYear() ? "Enter a valid year" : ""),
  yearsExperience: (v) => (v !== "" && (!/^\d{1,2}$/.test(v) || +v > 99) ? "Enter valid years of experience" : ""),
  contactPerson: (v) => (!v.trim() ? "Contact person is required" : ""),
  email: (v) => (!v.trim() ? "Email is required" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Enter a valid email address" : ""),
  phone: (v) => (!/^[6-9]\d{9}$/.test(v) ? "Enter a valid 10-digit mobile number" : ""),
  whatsapp: (v) => (v && !/^[6-9]\d{9}$/.test(v) ? "Enter a valid 10-digit mobile number" : ""),
  website: (v) => (v && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/.test(v) ? "Enter a valid URL" : ""),
  addressLine: (v) => (!v.trim() ? "Address is required" : ""),
  city: (v) => (!v.trim() ? "City is required" : ""),
  state: (v) => (!v.trim() ? "State is required" : ""),
  pincode: (v) => (!/^\d{6}$/.test(v) ? "Enter a valid 6-digit pincode" : ""),
  mapLink: (v) => (v && !/^https?:\/\//.test(v) ? "Enter a valid link" : ""),
  destinations: (v) => (!v.length ? "Add at least one destination" : ""),
  gst: (v) => (v && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v) ? "Enter a valid GSTIN" : ""),
  pan: (v) => (v && !/^[A-Z]{5}\d{4}[A-Z]$/.test(v) ? "Enter a valid PAN" : ""),
  accountNumber: (v) => (v && !/^\d{9,18}$/.test(v) ? "Enter 9 to 18 digits" : ""),
  confirmAccountNumber: (v, data) => (
    data.accountNumber && v !== data.accountNumber ? "Account numbers do not match" : ""
  ),
  ifsc: (v) => (v && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v) ? "Enter a valid IFSC code" : ""),
  upiId: (v) => (v && !/^[\w.-]+@[\w]+$/.test(v) ? "Enter a valid UPI ID" : ""),
  invoicePrefix: (v) => (v && !/^[A-Z0-9/_-]{1,12}$/.test(v) ? "Use up to 12 letters, numbers, - or /" : ""),
  advancePercent: (v) => (!/^\d{1,3}$/.test(v) || +v < 10 || +v > 100 ? "Enter 10 to 100" : ""),
  minNoticeDays: (v) => (!/^\d{1,2}$/.test(v) || +v > 60 ? "Enter 0 to 60 days" : ""),
  cancellationPolicy: policyRule,
  refundPolicy: policyRule,
  customerTerms: policyRule,
};

function validate(data) {
  const errors = {};
  Object.entries(rules).forEach(([key, check]) => {
    const message = check(data[key] ?? "", data);
    if (message) errors[key] = message;
  });

  if (data.gst && data.pan && !errors.gst && !errors.pan && data.gst.slice(2, 12) !== data.pan) {
    errors.pan = "PAN does not match the PAN inside your GSTIN";
  }

  return errors;
}

const isFilled = (value) =>
  Array.isArray(value) ? value.length > 0 : Boolean(String(value ?? "").trim());

const maskAccount = (value) =>
  value ? `${"•".repeat(Math.max(value.length - 4, 0))}${value.slice(-4)}` : "";

const formatPhone = (value) =>
  value && value.length === 10 ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : value;

const uploadImage = async (file, onUpload) =>
  onUpload ? onUpload(file) : URL.createObjectURL(file);

// Add New Package page sarkhe: rounded-xl, px-4 py-3
const inputClass = (hasError) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
    hasError
      ? "border-red-300 focus:border-red-400 focus:ring-red-100"
      : "border-slate-300 focus:border-violet-600 focus:ring-violet-600/15"
  }`;

const viewBoxClass = "rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900";

const cardClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

function ViewValue({ kind, name, value }) {
  if (!isFilled(value)) return <span className="font-normal text-slate-400">Not provided</span>;
  if (kind === "phone") return formatPhone(value);
  if (kind === "percent") return `${value}%`;
  if (kind === "days") return `${value} ${String(value) === "1" ? "day" : "days"}`;
  if (kind === "mask") return <span className="font-mono tracking-wide">{maskAccount(value)}</span>;
  if (kind === "mono") return <span className="font-mono tracking-wide">{value}</span>;
  if (kind === "email") return <a href={`mailto:${value}`} className="text-violet-700 hover:underline">{value}</a>;
  if (kind === "link") return <a href={value} target="_blank" rel="noreferrer noopener" className="break-all text-violet-700 hover:underline">{value}</a>;
  return <span className={kind === "multiline" || name === "about" ? "whitespace-pre-line font-normal leading-6" : ""}>{value}</span>;
}

function FieldLabel({ editing, name, label, required }) {
  const content = <>{label}{required && <span className="ml-0.5 text-red-500">*</span>}</>;
  return editing
    ? <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-slate-700">{content}</label>
    : <p className="mb-1.5 text-sm font-medium text-slate-700">{content}</p>;
}

function Field({
  label, name, data, errors, editing, onChange, type = "text", kind,
  options = [], placeholder, hint, span = 1, required = false, maxLength,
  inputMode, showCount = false,
}) {
  const value = data[name] ?? "";
  const error = errors[name];
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;

  return (
    <div className={span === 2 ? "sm:col-span-2" : ""}>
      <FieldLabel editing={editing} name={name} label={label} required={required} />
      {!editing ? (
        <div className={`${viewBoxClass} ${type === "textarea" ? "min-h-[112px]" : "min-h-[46px]"}`}>
          <ViewValue kind={type === "textarea" ? "multiline" : kind} name={name} value={value} />
        </div>
      ) : type === "textarea" ? (
        <textarea
          id={name}
          rows={4}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(e) => onChange(name, e.target.value)}
          className={`${inputClass(error)} resize-none`}
        />
      ) : type === "select" ? (
        <select
          id={name}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(e) => onChange(name, e.target.value)}
          className={inputClass(error)}
        >
          <option value="">Select an option</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input
          id={name}
          type={type}
          value={value}
          maxLength={maxLength}
          inputMode={inputMode}
          placeholder={placeholder}
          autoComplete={type === "password" ? "new-password" : "off"}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(e) => onChange(name, e.target.value)}
          className={inputClass(error)}
        />
      )}

      {editing && (error || hint || (showCount && maxLength)) && (
        <div className="mt-1.5 flex items-start justify-between gap-3 text-xs">
          <div>
            {error ? (
              <p id={`${name}-error`} className="flex items-center gap-1.5 text-red-600">
                <AlertCircle size={13} />{error}
              </p>
            ) : hint ? (
              <p id={`${name}-hint`} className="text-slate-500">{hint}</p>
            ) : null}
          </div>
          {showCount && maxLength && <span className="ml-auto shrink-0 text-slate-400">{String(value).length}/{maxLength}</span>}
        </div>
      )}
    </div>
  );
}

function TagField({ label, name, data, errors, editing, onChange, placeholder, required = false, span = 2 }) {
  const [text, setText] = useState("");
  const tags = data[name] || [];
  const error = errors[name];

  const addTag = () => {
    const value = text.trim();
    if (!value) return;
    if (!tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) onChange(name, [...tags, value]);
    setText("");
  };

  return (
    <div className={span === 2 ? "sm:col-span-2" : ""}>
      <p className="mb-1.5 text-sm font-medium text-slate-700">{label}{required && <span className="ml-0.5 text-red-500">*</span>}</p>
      <div className={`min-h-[46px] rounded-xl border p-2 ${editing ? `bg-white ${error ? "border-red-300" : "border-slate-300"}` : "border-slate-200 bg-slate-50"}`}>
        <div className="flex flex-wrap items-center gap-2">
          {!tags.length && !editing && <span className="px-2 py-1 text-sm text-slate-400">Not provided</span>}
          {tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-800 ring-1 ring-inset ring-violet-100">
              {tag}
              {editing && <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(name, tags.filter((item) => item !== tag))} className="text-violet-600 hover:text-red-600"><X size={13} /></button>}
            </span>
          ))}
          {editing && (
            <div className="flex min-w-[170px] flex-1 items-center gap-1">
              <input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); }
              }} className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-slate-400" />
              <button type="button" onClick={addTag} aria-label={`Add ${label}`} className="rounded-md p-1.5 text-violet-700 hover:bg-violet-50"><Plus size={16} /></button>
            </div>
          )}
        </div>
      </div>
      {editing && error && <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600"><AlertCircle size={13} />{error}</p>}
    </div>
  );
}

function Notice({ tone = "info", icon: Icon, children }) {
  const styles = tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-200 bg-slate-50 text-slate-700";
  return <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`}><Icon size={17} className="mt-0.5 shrink-0" /><p className="leading-6">{children}</p></div>;
}

function Switch({ checked, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600/25 ${checked ? "bg-violet-600" : "bg-slate-300"} ${disabled ? "cursor-default opacity-60" : ""}`}>
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

function ToggleField({ label, description, name, data, editing, onChange }) {
  return (
    <div className="flex items-start justify-between gap-6 rounded-xl border border-slate-200 p-4">
      <div className="min-w-0"><p className="text-sm font-medium text-slate-900">{label}</p><p className="mt-1 text-sm text-slate-500">{description}</p></div>
      <Switch checked={Boolean(data[name])} disabled={!editing} label={label} onChange={(next) => onChange(name, next)} />
    </div>
  );
}

const notificationEvents = [
  ["newBooking", "New booking", "When a traveller books one of your packages"],
  ["payment", "Payment received", "When a booking payment is confirmed"],
  ["cancellation", "Cancellation", "When a traveller cancels a booking"],
  ["payout", "Payout update", "When a payout is processed or fails"],
];
const notificationChannels = [["email", "Email"], ["whatsapp", "WhatsApp"], ["sms", "SMS"]];

function NotificationMatrix({ data, editing, onChange }) {
  const prefs = data.notifications || {};
  const toggle = (event, channel, next) => onChange("notifications", { ...prefs, [event]: { ...(prefs[event] || {}), [channel]: next } });

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[480px] text-left text-sm">
        <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="px-4 py-3">Alert</th>{notificationChannels.map(([key, label]) => <th key={key} className="px-4 py-3 text-center">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">
          {notificationEvents.map(([event, title, description]) => (
            <tr key={event}>
              <td className="px-4 py-3"><p className="font-medium text-slate-900">{title}</p><p className="text-xs text-slate-500">{description}</p></td>
              {notificationChannels.map(([channel, label]) => <td key={channel} className="px-4 py-3 text-center"><Switch checked={Boolean(prefs[event]?.[channel])} disabled={!editing} label={`${title} by ${label}`} onChange={(next) => toggle(event, channel, next)} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SignatureField({ data, editing, uploading, onPick, onRemove }) {
  const url = data.invoiceSignature;
  return (
    <div className="sm:col-span-2">
      <p className="mb-1.5 text-sm font-medium text-slate-700">Authorised signature / stamp</p>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex h-20 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-white">
          {url ? <img src={url} alt="Authorised signature" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-slate-400">Not provided</span>}
        </div>
        <p className="min-w-[160px] flex-1 text-xs leading-5 text-slate-500">Printed at the bottom of every invoice. A PNG with a transparent background works best.</p>
        {editing && <div className="flex gap-2">
          <button type="button" onClick={onPick} disabled={uploading} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">{uploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}{uploading ? "Uploading..." : url ? "Replace" : "Upload"}</button>
          {url && !uploading && <button type="button" onClick={onRemove} className="rounded-xl px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50">Remove</button>}
        </div>}
      </div>
    </div>
  );
}

function GalleryField({ data, editing, onChange, onError, onStartEdit, onUpload }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const photos = data.gallery || [];

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    const valid = files.filter((file) => file.type.startsWith("image/") && file.size <= MAX_IMAGE_MB * 1024 * 1024);
    const accepted = valid.slice(0, MAX_PHOTOS - photos.length);
    if (valid.length < files.length) onError(`Some files were skipped. Use images smaller than ${MAX_IMAGE_MB} MB.`);
    if (valid.length > MAX_PHOTOS - photos.length) onError(`You can add up to ${MAX_PHOTOS} photos.`);
    if (!accepted.length) return;

    try {
      setBusy(true);
      const results = await Promise.allSettled(accepted.map((file) => uploadImage(file, onUpload)));
      const added = results.flatMap((result, index) => result.status === "fulfilled" ? [{
        id: `${accepted[index].name}-${accepted[index].lastModified}-${Math.random().toString(36).slice(2, 8)}`,
        url: result.value,
        name: accepted[index].name,
      }] : []);
      if (added.length < accepted.length) onError("Some photos could not be uploaded. Please try again.");
      if (added.length) onChange("gallery", [...photos, ...added]);
    } finally {
      setBusy(false);
    }
  };

  if (!photos.length && !editing) return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200"><Images size={20} /></span>
      <p className="mt-3 text-sm font-medium text-slate-900">No photos added yet</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">Add up to {MAX_PHOTOS} images of your team, office or past trips.</p>
      <button type="button" onClick={onStartEdit} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><Plus size={15} />Add photos</button>
    </div>
  );

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs text-slate-500"><span>{photos.length} of {MAX_PHOTOS} photos</span>{editing && <span>JPG or PNG, up to {MAX_IMAGE_MB} MB each</span>}</div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {photos.map((photo) => <div key={photo.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <img src={photo.url} alt={photo.name} className="h-full w-full object-cover" />
          {editing && <button type="button" aria-label={`Remove ${photo.name}`} onClick={() => onChange("gallery", photos.filter((item) => item.id !== photo.id))} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-red-600"><X size={14} /></button>}
        </div>)}
        {editing && photos.length < MAX_PHOTOS && <>
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 text-sm font-medium text-slate-500 hover:border-violet-600 hover:bg-violet-50 hover:text-violet-700">{busy ? <Loader2 size={20} className="animate-spin" /> : <Plus size={20} />}{busy ? "Uploading..." : "Add photos"}</button>
          <input ref={inputRef} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
        </>}
      </div>
    </div>
  );
}

function DocumentUploads({ data, editing, onDocumentChange, onStartEdit }) {
  const docs = data.documents || defaultProfile.documents;
  const visibleDocs = documentFields.filter(
    (doc) => doc.name !== "registration" || data.vendorType === "Agency"
  );
  const uploadedCount = visibleDocs.filter((doc) => docs[doc.name]).length;

  // View mode madhe upload kela tar apoap edit mode suru hoto
  const handleSelect = (event, name) => {
    if (!editing) onStartEdit();
    onDocumentChange(event, name);
  };

  return (
    <div>
      <div className="mb-5 flex justify-end">
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{uploadedCount} of {visibleDocs.length} uploaded</span>
      </div>

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">Verification status</p>
          <p className="mt-1 text-xs text-slate-600">Your documents may require review by the admin team.</p>
        </div>
        <span className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{data.verificationStatus || "Pending Verification"}</span>
      </div>

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
        {visibleDocs.map((doc) => {
          const file = docs[doc.name];
          const fileName = file instanceof File ? file.name : file?.name || "";
          return (
            <li key={doc.name} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${file ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"}`}>
                  {file ? <CheckCircle2 size={19} /> : <FileText size={19} />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">{doc.label}{doc.required && <span className="ml-1 text-red-500">*</span>}</p>
                  <p className="mt-0.5 break-all text-xs text-slate-500">{fileName || "PDF, JPG or PNG · Maximum 5 MB"}</p>
                </div>
              </div>

              <label className="inline-flex w-fit shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-violet-600 hover:bg-violet-50 hover:text-violet-700 focus-within:ring-4 focus-within:ring-violet-600/15">
                <Upload size={15} />
                {file ? "Replace File" : "Upload"}
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only" onChange={(event) => handleSelect(event, doc.name)} />
              </label>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-xs text-slate-500">Accepted formats: PDF, JPG and PNG. Maximum size: 5 MB per document. Changes are saved when you click Save changes.</p>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return <div className="flex items-start gap-3"><Icon size={18} className="mt-0.5 shrink-0 text-slate-400" /><div className="min-w-0"><p className="text-xs text-slate-500">{label}</p><p className="truncate text-sm font-semibold text-slate-900">{value || "Not provided"}</p></div></div>;
}

function LogoCircle({ logo, initial, className = "" }) {
  return logo
    ? <img src={logo} alt="Business logo" className={`rounded-full border-4 border-white bg-white object-cover shadow-sm ${className}`} />
    : <div className={`flex items-center justify-center rounded-full border-4 border-white bg-white font-semibold text-violet-700 shadow-sm ${className}`}>{initial}</div>;
}

export default function BusinessProfile({
  initialData = defaultProfile,
  status = "Active",
  onSave,
  onUpload,
}) {
  const [profile, setProfile] = useState(() => ({
    ...defaultProfile, ...initialData,
    documents: { ...defaultProfile.documents, ...(initialData.documents || {}) },
  }));
  const [draft, setDraft] = useState(() => ({
    ...defaultProfile, ...initialData,
    documents: { ...defaultProfile.documents, ...(initialData.documents || {}) },
  }));
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [uploading, setUploading] = useState({});
  const logoInput = useRef(null);
  const signatureInput = useRef(null);
  const coverInput = useRef(null);
  const tabRefs = useRef({});
  const tabScroller = useRef(null);
  const panelRef = useRef(null);
  const [tabScroll, setTabScroll] = useState({ left: false, right: false });

  const data = editing ? draft : profile;
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(profile);
  const currentTab = tabs.find((tab) => tab.id === activeTab);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const vendor = getVendorProfile();
    if (!vendor) return undefined;
    const applyVendor = (profileVendor) => {
      setProfile((prev) => ({
        ...prev,
        businessName: profileVendor.businessName || profileVendor.business_name || profileVendor.name || prev.businessName,
        contactPerson: profileVendor.name || prev.contactPerson,
        email: profileVendor.email || prev.email,
        phone: profileVendor.mobileNumber || profileVendor.phone || "",
      }));
      setDraft((prev) => ({
        ...prev,
        businessName: profileVendor.businessName || profileVendor.business_name || profileVendor.name || prev.businessName,
        contactPerson: profileVendor.name || prev.contactPerson,
        email: profileVendor.email || prev.email,
        phone: profileVendor.mobileNumber || profileVendor.phone || "",
      }));
    };
    applyVendor(vendor);
    const refresh = (event) => applyVendor(event.detail || getVendorProfile());
    window.addEventListener("vendor-profile-updated", refresh);
    return () => window.removeEventListener("vendor-profile-updated", refresh);
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const guard = (event) => {
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (!window.confirm("You have unsaved changes. Leave this page without saving?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, [dirty]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Active tab scroll karun dakhav (single-row tab bar madhe)
  useEffect(() => {
    tabRefs.current[activeTab]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeTab]);

  // Tab bar madhe left / right la aniki tabs aslyache arrows ni dakhavto
  const updateTabScroll = () => {
    const el = tabScroller.current;
    if (!el) return;
    setTabScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  };

  useEffect(() => {
    updateTabScroll();
    window.addEventListener("resize", updateTabScroll);
    return () => window.removeEventListener("resize", updateTabScroll);
  }, []);

  const scrollTabs = (direction) =>
    tabScroller.current?.scrollBy({ left: direction * 240, behavior: "smooth" });

  const showError = (message) => setToast({ type: "error", message });
  const tabHasError = (tabId) => tabFields[tabId].some((field) => errors[field]);

  const handleChange = (name, value) => {
    const upper = ["gst", "pan", "ifsc", "invoicePrefix"].includes(name);
    const digitsOnly = ["phone", "whatsapp", "pincode", "accountNumber", "confirmAccountNumber", "establishedYear", "yearsExperience", "advancePercent", "minNoticeDays"].includes(name);
    let next = value;
    if (upper && typeof value === "string") next = value.toUpperCase().replace(/\s/g, "");
    if (digitsOnly && typeof value === "string") next = value.replace(/\D/g, "");

    setDraft((previous) => ({ ...previous, [name]: next }));
    if (errors[name] || (["gst", "pan"].includes(name) && (errors.gst || errors.pan)) ||
      (["accountNumber", "confirmAccountNumber"].includes(name) && (errors.accountNumber || errors.confirmAccountNumber))) {
      setErrors((previous) => ({
        ...previous,
        [name]: "",
        ...( ["gst", "pan"].includes(name) ? { gst: "", pan: "" } : {}),
        ...( ["accountNumber", "confirmAccountNumber"].includes(name) ? { accountNumber: "", confirmAccountNumber: "" } : {}),
      }));
    }
  };

  const startEdit = () => {
    if (editing) return;
    setDraft({
      ...profile,
      documents: { ...defaultProfile.documents, ...(profile.documents || {}) },
    });
    setErrors({});
    setEditing(true);
  };

  const cancelEdit = () => {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setDraft({
      ...profile,
      documents: { ...defaultProfile.documents, ...(profile.documents || {}) },
    });
    setErrors({});
    setEditing(false);
  };

  const handleSave = async () => {
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      const firstTab = tabs.find((tab) => tabFields[tab.id].some((field) => found[field]));
      if (firstTab) setActiveTab(firstTab.id);
      showError("Please correct the highlighted fields.");
      return;
    }

    try {
      setSaving(true);
      if (onSave) {
        await onSave(draft);
      } else {
        const result = await updateVendorProfile({
          name: draft.contactPerson?.trim(),
          mobileNumber: draft.phone?.trim(),
        });
        const updatedVendor =
          result?.data?.vendor || result?.vendor || result?.data;
        if (updatedVendor) {
          updateStoredVendorProfile(updatedVendor);
        }
      }
      setProfile(draft);
      setEditing(false);
      setToast({ type: "success", message: onSave ? "Business profile saved successfully." : "Contact person and mobile number saved. Other profile fields are not stored on the server yet." });
    } catch (error) {
      const serverErrors = error?.fieldErrors || error?.response?.data?.errors;
      if (serverErrors && typeof serverErrors === "object") {
        setErrors(serverErrors);
        const firstTab = tabs.find((tab) => tabFields[tab.id].some((field) => serverErrors[field]));
        if (firstTab) setActiveTab(firstTab.id);
        showError("Please correct the highlighted fields.");
      } else {
        showError(error?.message || "Unable to save changes. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDocumentChange = (event, name) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!allowedTypes.includes(file.type)) {
      showError("Please upload a PDF, JPG or PNG file.");
      return;
    }
    if (file.size > MAX_DOCUMENT_MB * 1024 * 1024) {
      showError("Document size must not exceed 5 MB.");
      return;
    }

    setDraft((previous) => ({
      ...previous,
      documents: { ...(previous.documents || {}), [name]: file },
    }));
    setToast({ type: "success", message: "Document selected successfully." });
  };

  const pickImage = (field, label) => async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_MB * 1024 * 1024) {
      showError(`${label} must be an image smaller than ${MAX_IMAGE_MB} MB.`);
      return;
    }
    try {
      setUploading((previous) => ({ ...previous, [field]: true }));
      const url = await uploadImage(file, onUpload);
      handleChange(field, url);
    } catch {
      showError(`Unable to upload ${label.toLowerCase()}. Please try again.`);
    } finally {
      setUploading((previous) => ({ ...previous, [field]: false }));
    }
  };

  const openPicker = (ref) => {
    startEdit();
    ref.current?.click();
  };

  // Quick Actions > Edit Profile: edit mode suru karun direct form paryant scroll
  const goToEdit = () => {
    setActiveTab("general");
    startEdit();
    requestAnimationFrame(() =>
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  };

  const handleTabKeyDown = (event) => {
    const index = tabs.findIndex((tab) => tab.id === activeTab);
    let next = null;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    const nextId = tabs[next].id;
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const common = { data, errors, editing, onChange: handleChange };
  const initial = (data.name || "B").trim().charAt(0).toUpperCase();

  return (
    <div className="w-full">
      {toast && <div role={toast.type === "error" ? "alert" : "status"} className={`fixed right-4 top-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.type === "success" ? "bg-emerald-600" : "bg-red-600"}`}>
        {toast.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}{toast.message}
      </div>}

      <div className="mb-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500"><span>Vendor Portal</span><ChevronRight size={14} className="text-slate-300" /><span>Business Profile</span></nav>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Business Profile</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Manage your travel business details and contact information.</p>
      </div>

      <input ref={coverInput} type="file" accept="image/*" onChange={pickImage("cover", "Cover")} className="hidden" />
      <input ref={logoInput} type="file" accept="image/*" onChange={pickImage("logo", "Logo")} className="hidden" />
      <input ref={signatureInput} type="file" accept="image/*" onChange={pickImage("invoiceSignature", "Signature")} className="hidden" />

      <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="relative h-32 bg-gradient-to-r from-slate-700 via-slate-600 to-slate-500 bg-cover bg-center sm:h-40" style={data.cover ? { backgroundImage: `url(${data.cover})` } : undefined}>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/30 to-transparent" />
          <button type="button" onClick={() => openPicker(coverInput)} disabled={uploading.cover} className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-xl bg-slate-900/70 px-3 py-2 text-xs font-medium text-white backdrop-blur hover:bg-slate-900/85 disabled:opacity-60">
            {uploading.cover ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}{uploading.cover ? "Uploading..." : "Change Cover"}
          </button>
        </div>

        <div className="px-5 pb-6 sm:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
            <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:gap-6">
              {/* Logo banner chya khali edge var overlap hoto */}
              <div className="relative -mt-12 h-24 w-24 shrink-0 sm:-mt-14 sm:h-28 sm:w-28">
                <LogoCircle logo={data.logo} initial={initial} className="h-full w-full text-4xl" />
                <button type="button" onClick={() => openPicker(logoInput)} disabled={uploading.logo} aria-label="Change business logo" className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white shadow hover:bg-violet-700 disabled:opacity-60">
                  {uploading.logo ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                </button>
              </div>
              <div className="min-w-0 sm:pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">{data.name || "Business name"}</h2>
                  {status && <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">{status}</span>}
                  {data.bookingsPaused && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">Bookings paused</span>}
                </div>
                <p className="mt-1 text-sm font-medium text-violet-700">{data.tagline || "Add a short tagline"}</p>
                <p className="mt-1 text-sm text-slate-500">Travel &amp; Tourism{data.businessType ? ` • ${data.businessType}` : ""}</p>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">{data.about}</p>
              </div>
            </div>
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 lg:mt-5 lg:w-72 lg:shrink-0">
              <InfoRow icon={ScrollText} label="Registration Number" value={data.registrationNo} />
              <InfoRow icon={CalendarDays} label="Established Year" value={data.establishedYear} />
              <InfoRow icon={Building2} label="Business Type" value={data.businessType} />
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <div>
            {/* Single-row tab bar: jast tabs asle tar scroll + arrows dakhavtat */}
            <div className="relative mb-5">
              <div
                ref={tabScroller}
                onScroll={updateTabScroll}
                role="tablist"
                aria-label="Business profile sections"
                onKeyDown={handleTabKeyDown}
                className="flex gap-1 overflow-x-auto border-b border-slate-200 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return <button key={tab.id} ref={(element) => { tabRefs.current[tab.id] = element; }} id={`tab-${tab.id}`} type="button" role="tab" aria-selected={active} aria-controls={`panel-${tab.id}`} tabIndex={active ? 0 : -1} onClick={() => setActiveTab(tab.id)}
                    className={`-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:bg-slate-100 ${active ? "border-violet-600 text-violet-700" : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"}`}>
                    {tab.label}{tabHasError(tab.id) && <span className="h-2 w-2 rounded-full bg-red-500" aria-label="Has errors" />}
                  </button>;
                })}
              </div>

              {tabScroll.left && (
                <button type="button" aria-label="Scroll tabs left" onClick={() => scrollTabs(-1)} className="absolute inset-y-0 left-0 z-10 flex w-12 items-center justify-start bg-gradient-to-r from-slate-100 via-slate-100/90 to-transparent pb-px text-slate-500 transition hover:text-violet-700">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow ring-1 ring-slate-200"><ChevronLeft size={16} /></span>
                </button>
              )}
              {tabScroll.right && (
                <button type="button" aria-label="Scroll tabs right" onClick={() => scrollTabs(1)} className="absolute inset-y-0 right-0 z-10 flex w-12 items-center justify-end bg-gradient-to-l from-slate-100 via-slate-100/90 to-transparent pb-px text-slate-500 transition hover:text-violet-700">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow ring-1 ring-slate-200"><ChevronRight size={16} /></span>
                </button>
              )}
            </div>

            <section ref={panelRef} role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`} className={`${cardClass} scroll-mt-6`}>
              {activeTab === "closure" ? (
                <AccountClosure tab={currentTab} setToast={setToast} />
              ) : (
                <ProfileSectionHeader
                  tab={currentTab}
                  editing={editing}
                  onEdit={startEdit}
                  onCancel={cancelEdit}
                  onSave={handleSave}
                  saving={saving}
                />
              )}

              {activeTab === "general" && <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Field {...common} label="Business Name" name="name" required />
                <Field {...common} label="Vendor Type" name="vendorType" type="select" options={["Agency", "Individual"]} required />
                <Field {...common} label="Business Type" name="businessType" type="select" options={businessTypes} required />
                <Field {...common} label="Registration Number" name="registrationNo" kind="mono" required />
                <Field {...common} label="Established Year" name="establishedYear" type="select" options={years} required />
                <Field {...common} label="Years of Experience" name="yearsExperience" inputMode="numeric" maxLength={2} placeholder="e.g. 5" />
                <Field {...common} label="Website" name="website" kind="link" placeholder="https://www.yourbusiness.com" />
                <Field {...common} label="Tagline" name="tagline" maxLength={80} showCount placeholder="e.g. Explore • Discover • Travel" />
                <Field {...common} label="Team size" name="teamSize" type="select" options={teamSizes} />
                <TagField {...common} label="Languages spoken" name="languages" placeholder="Type a language and press Enter" span={1} />
                <Field {...common} label="Description" name="about" type="textarea" span={2} maxLength={500} showCount required placeholder="Describe your services, experience and what sets you apart." hint="Minimum 30 characters." />
              </div>}

              {activeTab === "contact" && <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Field {...common} label="Contact Person / Owner Name" name="contactPerson" required />
                <Field {...common} label="Business Email" name="email" type="email" kind="email" required />
                <Field {...common} label="Phone Number" name="phone" kind="phone" maxLength={10} inputMode="numeric" placeholder="10-digit mobile number" required />
                <Field {...common} label="WhatsApp Number" name="whatsapp" kind="phone" maxLength={10} inputMode="numeric" placeholder="10-digit mobile number" />
                <Field {...common} label="Customer Support Hours" name="supportHours" span={2} placeholder="e.g. 9:00 AM - 7:00 PM" />
              </div>}

              {activeTab === "address" && <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Field {...common} label="Registered Address" name="addressLine" span={2} required />
                <Field {...common} label="City" name="city" required />
                <Field {...common} label="State" name="state" required />
                <Field {...common} label="Pincode" name="pincode" maxLength={6} inputMode="numeric" required />
                <Field {...common} label="Google Maps Link" name="mapLink" kind="link" placeholder="https://maps.google.com/..." />
                <TagField {...common} label="Operating Destinations" name="destinations" placeholder="Type a destination and press Enter" required />
              </div>}

              {activeTab === "gallery" && <GalleryField data={data} editing={editing} onChange={handleChange} onError={showError} onStartEdit={startEdit} onUpload={onUpload} />}

              {activeTab === "legal" && <>
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                  <Field {...common} label="GST Number (GSTIN)" name="gst" kind="mono" maxLength={15} placeholder="e.g. 27ABCDE1234F1Z5" />
                  <Field {...common} label="PAN Number" name="pan" kind="mono" maxLength={10} placeholder="e.g. ABCDE1234F" />
                  <Field {...common} label="Tourism Registration Number" name="tourismRegNo" kind="mono" hint="IATA, TAAI or state tourism registration, if applicable." />
                </div>
                <div className="mt-8 border-t border-slate-100 pt-6">
                  <h4 className="text-sm font-semibold text-slate-900">Invoice settings</h4>
                  <p className="mt-1 text-sm text-slate-500">Used on every invoice generated for your bookings.</p>
                  <div className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    <Field {...common} label="Invoice prefix" name="invoicePrefix" kind="mono" maxLength={12} placeholder="e.g. SUN-" hint="Invoices will be numbered like SUN-0001." />
                    <Field {...common} label="GST on package price" name="gstMode" type="select" options={gstModes} />
                    <SignatureField data={data} editing={editing} uploading={uploading.invoiceSignature} onPick={() => openPicker(signatureInput)} onRemove={() => handleChange("invoiceSignature", "")} />
                    <Field {...common} label="Note on invoice" name="invoiceNote" type="textarea" span={2} maxLength={300} showCount placeholder="e.g. Thank you for travelling with us." />
                  </div>
                </div>
              </>}

              {activeTab === "documents" && (
                <DocumentUploads
                  data={data}
                  editing={editing}
                  onDocumentChange={handleDocumentChange}
                  onStartEdit={startEdit}
                />
              )}

              {activeTab === "bank" && <div className="space-y-6">
                <Notice tone="warning" icon={AlertCircle}>Payouts are credited only to this account. The account holder name should match your registered business name to avoid payment delays.</Notice>
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  <Field {...common} label="Account Holder Name" name="accountHolder" />
                  <Field {...common} label="Bank Name" name="bankName" />
                  <Field {...common} label="Account Number" name="accountNumber" kind="mask" maxLength={18} inputMode="numeric" />
                  {editing && <Field {...common} label="Confirm Account Number" name="confirmAccountNumber" type="password" maxLength={18} inputMode="numeric" />}
                  {!editing && <Field {...common} label="Confirm Account Number" name="confirmAccountNumber" kind="mask" />}
                  <Field {...common} label="IFSC Code" name="ifsc" kind="mono" maxLength={11} placeholder="e.g. SBIN0001234" />
                  <Field {...common} label="UPI ID" name="upiId" placeholder="name@bank" />
                  <Field {...common} label="Payout Cycle" name="payoutCycle" type="select" options={payoutCycles} />
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-medium text-slate-800">Bank verification</p>
                  <p className="mt-1 text-xs text-slate-500">Status: {data.verificationStatus || "Pending Verification"}</p>
                </div>
              </div>}

              {activeTab === "policies" && <div className="space-y-6">
                <Notice icon={ScrollText}>These policies apply to all your packages unless a package defines its own terms. Be specific about timelines and percentages to avoid disputes.</Notice>
                <div className="grid gap-y-5">
                  <Field {...common} label="Cancellation Policy" name="cancellationPolicy" type="textarea" maxLength={1000} showCount placeholder="e.g. Free cancellation up to 15 days before departure..." />
                  <Field {...common} label="Refund Policy" name="refundPolicy" type="textarea" maxLength={1000} showCount placeholder="e.g. Refunds are processed within 7 to 10 working days..." />
                  <Field {...common} label="Terms for Customers" name="customerTerms" type="textarea" maxLength={1000} showCount placeholder="e.g. ID proof required, travel insurance recommended..." />
                </div>
              </div>}

              {activeTab === "bookings" && <div className="space-y-6">
                {data.bookingsPaused && <Notice tone="warning" icon={AlertCircle}>Bookings are paused. Travellers cannot book your packages until you turn this off.</Notice>}
                <div className="grid gap-4">
                  <ToggleField {...common} name="bookingsPaused" label="Pause new bookings" description="Use this when you are on leave or fully booked. Existing bookings are not affected." />
                  <ToggleField {...common} name="autoAccept" label="Auto-accept bookings" description="Confirm bookings instantly instead of waiting for your approval." />
                </div>
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  <Field {...common} label="Advance payment (%)" name="advancePercent" kind="percent" maxLength={3} inputMode="numeric" required hint="Share of the total amount travellers pay to confirm a booking." />
                  <Field {...common} label="Minimum notice (days)" name="minNoticeDays" kind="days" maxLength={2} inputMode="numeric" required hint="Bookings close this many days before departure." />
                </div>
              </div>}

              {activeTab === "notifications" && <div className="space-y-6">
                <Notice icon={Bell}>Alerts are sent to {data.email || "your business email"} and {data.phone ? formatPhone(data.phone) : "your phone number"}. Update these on the Contact Info tab.</Notice>
                <NotificationMatrix data={data} editing={editing} onChange={handleChange} />
              </div>}
            </section>
          </div>
        </div>

        {/* Side cards: scroll karatana jagevar rahtat, right side rikame disat nahi */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          <section className={cardClass}>
            <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
            <ul className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">
              <li><button type="button" onClick={goToEdit} className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Pencil size={16} /></span>Edit Profile</button></li>
              <li><Link to="/vendor/settings" className="flex items-center gap-3 px-3 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Lock size={16} /></span>Change Password</Link></li>
            </ul>
          </section>
          <section className={cardClass}>
            <div className="flex items-start gap-4"><span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700"><Headphones size={28} /></span><div><h2 className="text-base font-bold text-violet-800">Need Help?</h2><p className="mt-1 text-xs leading-5 text-slate-500">Our support team is here to assist you with any queries.</p></div></div>
            <Link to="/vendor/support" className="mt-4 inline-flex items-center justify-center rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600/25">Contact Support</Link>
          </section>
        </aside>
      </div>

      {dirty && <div className="sticky bottom-4 z-40 mx-auto mt-6 flex w-full max-w-xl items-center justify-between gap-3 rounded-xl bg-slate-900 px-5 py-3 text-sm text-white shadow-xl">
        <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-amber-400" />You have unsaved changes</span>
        <div className="flex gap-2"><button type="button" onClick={cancelEdit} className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/10">Discard</button><button type="button" onClick={handleSave} disabled={saving} className="rounded-lg bg-violet-500 px-3 py-1.5 font-medium text-white hover:bg-violet-400 disabled:opacity-60">{saving ? "Saving..." : "Save"}</button></div>
      </div>}
    </div>
  );
}
