import { SalesError } from "./components/vendor/SalesList";
import { readEnquiries } from "./data/enquiries";
import { fetchEnquiries } from "./services/vendorEnquiriesService";
import { readQuotations } from "./data/quotations";
import { loadCustomers } from "./services/vendorCustomersService";
import { currentVendorScope, belongsToVendor } from "./utils/vendorScope";
import { useEffect, useState, useRef } from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import VendorSidebar from "./components/vendor/VendorSidebar";
import VendorNavbar from "./components/vendor/VendorNavbar";

import VendorDashboard from "./pages/vendor/VendorDashboard";
import BusinessProfile from "./pages/vendor/BusinessProfile";
import MyPackages from "./pages/vendor/MyPackages";
import PackageDetails from "./pages/vendor/PackageDetails";
import AddPackage from "./pages/vendor/AddPackage";
import VendorCalendar from "./pages/vendor/VendorCalendar";
import Booking, { BookingDetailsPage } from "./pages/vendor/Booking";
import TripsDepartures from "./pages/vendor/TripsDepartures";
import TripDepartureDetails from "./pages/vendor/TripDepartureDetails";
import EarningsPayouts from "./pages/vendor/EarningsPayouts";
import PayoutDetails from "./pages/vendor/PayoutDetails";
import AuthPage from "./pages/auth/AuthPage";
import {
  clearVendorSession,
  getVendorToken,
  getVendorProfile,
  hasVendorSession,
  updateStoredVendorProfile,
} from "./utils/vendorAuthStorage";
import { LOCAL_AUTH_ENABLED } from "./utils/localVendorAuth";
import { fetchVendorProfile } from "./services/vendorAuthService";
import ReviewsRatings from "./pages/vendor/ReviewsRatings";
import VendorNotifications from "./pages/vendor/VendorNotifications";
import SupportDashboard from "./pages/vendor/support/SupportDashboard";
import CreateTicket from "./pages/vendor/support/CreateTicket";
import MyTickets from "./pages/vendor/support/MyTickets";
import TicketDetails from "./pages/vendor/support/TicketDetails";
import HelpCenter from "./pages/vendor/support/HelpCenter";

import SecuritySettings from "./pages/vendor/SecuritySettings";
import ReportsAnalytics from "./pages/vendor/ReportsLive/ReportsLive";
import EnquiriesCallbacks, {
  EnquiryDetails,
} from "./pages/vendor/EnquiriesCallbacks";
import Customers from "./pages/vendor/Customers";
import CustomerDetails from "./pages/vendor/CustomerDetails";
import Quotations from "./pages/vendor/Quotations";
import QuotationDetails from "./pages/vendor/QuotationDetails";
import Expenses from "./pages/vendor/Expenses";
import { LiveExpenseReport as ExpenseReport } from "./pages/vendor/ReportsLive/ReportsLive";
import { LiveProfitLossReport as ProfitLossReport } from "./pages/vendor/ReportsLive/ReportsLive";

function extractVendor(result) {
  return result?.data?.vendor || result?.vendor || result?.data || result || null;
}

function normalizeStatus(vendor) {
  if (!vendor) return "";
  const raw =
    vendor.accountStatus ||
    vendor.account_status ||
    vendor.account?.status ||
    vendor.approvalStatus ||
    vendor.approval_status ||
    vendor.status ||
    "";
  const normalized = String(raw).trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (["PENDING_APPROVAL", "UNDER_REVIEW", "AWAITING_APPROVAL"].includes(normalized)) return "PENDING";
  if (["ACTIVE", "VERIFIED", "APPROVED"].includes(normalized)) return "APPROVED";
  if (["CLOSURE_REQUESTED", "CLOSURE_PENDING"].includes(normalized)) return "CLOSURE_REQUESTED";
  return normalized;
}

function VendorStatusScreen({ status, vendor }) {
  const reason =
    vendor?.rejectionReason ||
    vendor?.suspensionReason ||
    vendor?.statusReason ||
    vendor?.reason ||
    "";
  const messages = {
    PENDING: "Your vendor account is pending approval. Business operations are restricted.",
    REJECTED: `Your vendor account was rejected.${reason ? ` Reason: ${reason}` : ""}`,
    SUSPENDED: `Your vendor account is suspended.${reason ? ` Reason: ${reason}` : ""}`,
  };
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Vendor account status</h1>
      <p className="mt-3 text-sm text-slate-600">{messages[status] || "This account state cannot access the requested area safely."}</p>
    </div>
  );
}

function readJsonArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readBadges() {
  const scope = currentVendorScope();
  const bookings = readJsonArray("tour_bookings").filter((row) => belongsToVendor(row, scope));
  const notifications = readJsonArray("vendor_notifications");
  const enquiries = readEnquiries() || [];
  return {
    bookings: bookings.filter((item) => ["pending", "Pending", "new", "New", "inquiry"].includes(item.status)).length,
    notifications: notifications.filter((item) => item.read === false).length,
    enquiries: enquiries.filter((item) => ["New", "new"].includes(item.status)).length,
  };
}

function VendorApp() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [vendor, setVendor] = useState(() => getVendorProfile());
  const [profileLoading, setProfileLoading] = useState(Boolean(getVendorToken()) && !LOCAL_AUTH_ENABLED);
  const [badges, setBadges] = useState(() => (LOCAL_AUTH_ENABLED ? readBadges() : { ...readBadges(), enquiries: 0 }));
  const [salesErrorPath, setSalesErrorPath] = useState("");
  const [retrySales, setRetrySales] = useState(0);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const serverNewEnquiries = useRef(null);
  const refreshBadges = () => {
    const next = readBadges();
    // With a backend, the enquiry badge must reflect server data, not browser storage.
    setBadges(LOCAL_AUTH_ENABLED ? next : { ...next, enquiries: serverNewEnquiries.current ?? 0 });
  };

  function handleLogout() {
    clearVendorSession();
    navigate("/login", { replace: true });
  }

  useEffect(() => {
    const token = getVendorToken();
    if (!token || LOCAL_AUTH_ENABLED) {
      return undefined;
    }

    let cancelled = false;
    fetchVendorProfile(token)
      .then((result) => {
        if (cancelled) return;
        const profile = extractVendor(result);
        if (profile) {
          updateStoredVendorProfile(profile);
          setVendor(profile);
        }
      })
      .catch((error) => {
        if (!cancelled && error?.status === 401) {
          clearVendorSession();
          navigate("/login", { replace: true });
        }
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    const refresh = () => refreshBadges();
    const profileRefresh = (event) => {
      setVendor(event.detail || getVendorProfile());
      refresh();
    };
    const events = ["storage", "sales:updated", "bookings:updated"];
    events.forEach((name) => window.addEventListener(name, refresh));
    window.addEventListener("vendor-profile-updated", profileRefresh);
    return () => {
      events.forEach((name) => window.removeEventListener(name, refresh));
      window.removeEventListener("vendor-profile-updated", profileRefresh);
    };
  }, []);

  useEffect(() => {
    if (LOCAL_AUTH_ENABLED || !getVendorToken()) return undefined;
    let active = true;
    fetchEnquiries().then(
      (rows) => {
        if (!active) return;
        serverNewEnquiries.current = rows.filter((row) => row.status === "New").length;
        refreshBadges();
      },
      () => {},
    );
    return () => { active = false; };
  }, [pathname]);

  // Customer screens already read the same complete booking/payment snapshot.
  useEffect(() => {
    if (!/^\/vendor\/(enquiries|quotations|bookings)(\/|$)/.test(pathname) || profileLoading) return;
    let revision = 0;
    const refresh = () => {
      if (document.hidden) return;
      const current = ++revision;
      refreshBadges();
      if (readEnquiries()?.some((row) => row.status !== "Converted") ||
          readQuotations()?.some((row) => row.status === "Accepted")) {
        loadCustomers(undefined, () => current === revision, (data) => {
          if (current === revision && !data.pendingPayments) {
            setSalesErrorPath(data.error || data.issues?.payments || data.issues?.sales ? pathname : "");
          }
        });
      } else setSalesErrorPath("");
    };
    const timer = window.setInterval(refresh, 60000);
    const events = ["storage", "focus", "bookings:updated", "payments:updated", "sales:updated"];
    events.forEach((name) => window.addEventListener(name, refresh));
    const first = window.setTimeout(refresh, 0);
    return () => {
      revision++;
      window.clearInterval(timer);
      window.clearTimeout(first);
      events.forEach((name) => window.removeEventListener(name, refresh));
    };
  }, [pathname, profileLoading, retrySales]);

  // Close mobile sidebar and scroll to top when the route changes.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
    const frame = window.requestAnimationFrame(() => setSidebarOpen(false));
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  // Close mobile sidebar with Escape.
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Lock page scroll while the mobile drawer is open.
  useEffect(() => {
    if (!sidebarOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);

  const status = normalizeStatus(vendor);
  const effectiveStatus =
    LOCAL_AUTH_ENABLED && (!status || status === "UNKNOWN") ? "APPROVED" : status;
  const enforceStatusRestrictions =
    !import.meta.env.DEV ||
    import.meta.env.VITE_ENFORCE_VENDOR_STATUS === "true";

  if (profileLoading) {
    return <div className="portal-loader" role="status">Loading your vendor portal…</div>;
  }

  if (effectiveStatus === "CLOSED") {
    clearVendorSession();
    return <Navigate to="/login" replace state={{ accountClosed: true }} />;
  }

  const restrictedStatuses = ["PENDING", "REJECTED", "SUSPENDED"];
  const allowedByStatus = {
    PENDING: ["/vendor/business-profile", "/vendor/support", "/vendor/settings"],
    REJECTED: ["/vendor/business-profile", "/vendor/support", "/vendor/settings"],
    SUSPENDED: ["/vendor/support", "/vendor/settings", "/vendor/business-profile"],
    CLOSURE_REQUESTED: ["/vendor", "/vendor/business-profile", "/vendor/bookings", "/vendor/trips", "/vendor/earnings", "/vendor/expenses", "/vendor/support", "/vendor/settings", "/vendor/notifications", "/vendor/reports"],
  };
  const statusAllowed =
    effectiveStatus === "CLOSURE_REQUESTED"
      ? allowedByStatus.CLOSURE_REQUESTED.some((path) => pathname === path || (path !== "/vendor" && pathname.startsWith(`${path}/`)) || (path === "/vendor" && pathname === "/vendor"))
      : (!restrictedStatuses.includes(effectiveStatus) ||
        allowedByStatus[effectiveStatus]?.some((path) => pathname === path || pathname.startsWith(`${path}/`)));

  if (
    enforceStatusRestrictions &&
    effectiveStatus &&
    !["APPROVED", "", "UNKNOWN"].includes(effectiveStatus) &&
    !statusAllowed
  ) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-100 p-6">
        <VendorStatusScreen status={effectiveStatus} vendor={vendor} />
      </div>
    );
  }

  if (
    enforceStatusRestrictions &&
    effectiveStatus === "UNKNOWN" &&
    !LOCAL_AUTH_ENABLED
  ) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-100 p-6">
        <VendorStatusScreen status="UNKNOWN" vendor={vendor} />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-slate-100">
      {/* Desktop Sidebar */}
      <div className="sticky top-0 hidden h-dvh shrink-0 lg:block">
        <VendorSidebar onLogout={handleLogout} vendor={vendor} badges={badges} />
      </div>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close sidebar overlay"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 h-full w-full bg-slate-950/60"
          />

          <div className="relative z-10 h-full w-72 max-w-[85vw]">
            <VendorSidebar
              onNavigate={() => setSidebarOpen(false)}
              onClose={() => setSidebarOpen(false)}
              onLogout={handleLogout}
              vendor={vendor}
              badges={badges}
            />
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex min-w-0 flex-1 flex-col">
        <VendorNavbar onMenuClick={() => setSidebarOpen(true)} vendor={vendor} unreadNotifications={badges.notifications} />

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {salesErrorPath === pathname && (
            <SalesError error="Unable to check linked sales against bookings and payments."
              retry={() => setRetrySales((value) => value + 1)} />
          )}
          <Routes key={currentVendorScope()?.id}>
            {/* Dashboard */}
            <Route index element={<VendorDashboard />} />
            {/* Business Profile */}
            <Route path="business-profile" element={<BusinessProfile />} />
            {/* Packages */}
            <Route path="packages" element={<MyPackages />} />
            <Route path="packages/new" element={<AddPackage />} />
            <Route path="packages/:id" element={<PackageDetails />} />
            {/* Calendar & Availability */}
            <Route path="calendar" element={<VendorCalendar />} />
            {/* Bookings */}
            <Route
              path="bookings/:bookingId"
              element={<BookingDetailsPage />}
            />
            <Route path="bookings" element={<Booking />} />
            <Route
              path="booking"
              element={<Navigate to="/vendor/bookings" replace />}
            />
            {/* Trips & Departures */}
            <Route path="trips" element={<TripsDepartures />} />
            <Route path="trips/:id" element={<TripDepartureDetails />} />
            {/* Earnings & Payouts */}
            <Route path="earnings" element={<EarningsPayouts />} />
            <Route path="earnings/:id" element={<PayoutDetails />} />
            <Route path="reviews" element={<ReviewsRatings />} />
            <Route path="notifications" element={<VendorNotifications />} />
            {/* Support */}
            <Route path="support" element={<SupportDashboard />} />
            <Route path="support/create" element={<CreateTicket />} />
            <Route path="support/tickets" element={<MyTickets />} />
            <Route
              path="support/tickets/:ticketId"
              element={<TicketDetails />}
            />
            <Route path="support/help" element={<HelpCenter />} />
            <Route path="settings" element={<SecuritySettings />} />
            <Route path="enquiries" element={<EnquiriesCallbacks />} />
            <Route path="enquiries/:id" element={<EnquiryDetails />} />
            <Route path="customers" element={<Customers />} />
            <Route path="customers/:id" element={<CustomerDetails />} />
            <Route path="quotations" element={<Quotations />} />
            <Route path="quotations/new" element={<QuotationDetails />} />
            <Route path="quotations/:id" element={<QuotationDetails />} />
            <Route path="expenses" element={<Expenses />} />
            {/* Reports & Analytics submodules */}
            <Route
              path="reports"
              element={<ReportsAnalytics section="overview" />}
            />
            <Route
              path="reports/sales"
              element={<ReportsAnalytics section="sales" />}
            />
            <Route
              path="reports/bookings"
              element={<ReportsAnalytics section="booking-reports" />}
            />
            <Route
              path="reports/revenue"
              element={<ReportsAnalytics section="earnings" />}
            />
            <Route
              path="reports/packages"
              element={<ReportsAnalytics section="packages" />}
            />
            <Route
              path="reports/customers"
              element={<ReportsAnalytics key="customers" section="customers" />}
            />
            <Route path="reports/expenses" element={<ExpenseReport />} />
            <Route
              path="reports/profit-loss"
              element={<ProfitLossReport />}
            />
            {/* Invalid Vendor Route */}
            <Route path="*" element={<Navigate to="/vendor" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function RequireVendorAuth() {
  const location = useLocation();

  return hasVendorSession() ? (
    <VendorApp />
  ) : (
    <Navigate to="/login" replace state={{ from: location.pathname }} />
  );
}

function AuthEntry() {
  return hasVendorSession() ? (
    <Navigate to="/vendor" replace />
  ) : (
    <AuthPage />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastContainer
        position="top-right"
        autoClose={1800}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />

      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<AuthEntry />} />
        <Route path="/register" element={<AuthEntry />} />
        <Route path="/forgot-password" element={<AuthEntry />} />
        <Route path="/reset-password" element={<AuthEntry />} />

        {/* Vendor Panel */}
        <Route path="/vendor/*" element={<RequireVendorAuth />} />

        {/* Invalid Route */}
        <Route path="*" element={<Navigate to="/vendor" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
