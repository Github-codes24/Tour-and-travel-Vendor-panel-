import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  UserRound,
  Settings,
  LogOut,
  X,
  ArrowRight,
} from "lucide-react";

import { clearVendorSession } from "../../utils/vendorAuthStorage";

const pageTitles = {
  "/vendor/support/help": ["Engagement", "Help Center / FAQs"],
  "/vendor/support/tickets": ["Engagement", "My Tickets"],
  "/vendor/support/create": ["Engagement", "Create Ticket"],
  "/vendor/reports/profit-loss": ["Finance & Insights", "Profit & Loss Report"],
  "/vendor/reports/expenses": ["Finance & Insights", "Expense Report"],
  "/vendor/reports/customers": ["Finance & Insights", "Customer Insights"],
  "/vendor/reports/packages": ["Finance & Insights", "Package Performance"],
  "/vendor/reports/revenue": ["Finance & Insights", "Revenue Report"],
  "/vendor/reports/bookings": ["Finance & Insights", "Booking Analytics"],
  "/vendor/reports/sales": ["Finance & Insights", "Sales Report"],
  "/vendor": ["Management", "Dashboard"],
  "/vendor/dashboard": ["Management", "Dashboard"],

  "/vendor/business-profile": ["Account", "Business Profile"],
  "/vendor/verification": ["Account", "Verification / KYC"],

  "/vendor/enquiries": ["Sales & Customers", "Enquiries & Callbacks"],
  "/vendor/customers": ["Sales & Customers", "Customers"],
  "/vendor/quotations": ["Sales & Customers", "Quotation Management"],
  "/vendor/quotations/new": ["Sales & Customers", "Create Quotation"],

  "/vendor/packages": ["Packages", "My Packages"],
  "/vendor/packages/new": ["Packages", "Add New Package"],
  "/vendor/calendar": ["Packages", "Availability Calendar"],
  "/vendor/availability": ["Packages", "Availability Calendar"],

  "/vendor/bookings": ["Operations", "Bookings"],
  "/vendor/trips": ["Operations", "Trips & Departures"],

  "/vendor/earnings": ["Finance & Insights", "Earnings & Payouts"],
  "/vendor/expenses": ["Finance & Insights", "Expense Management"],
  "/vendor/reports": ["Finance & Insights", "Reports & Analytics"],

  "/vendor/reviews": ["Engagement", "Reviews & Ratings"],
  "/vendor/notifications": ["Engagement", "Notifications"],
  "/vendor/support": ["Engagement", "Support"],

  "/vendor/settings": ["Account", "Security & Settings"],
};

function getPageInformation(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/vendor";

  if (pageTitles[path]) {
    return pageTitles[path];
  }

  if (path.startsWith("/vendor/quotations/")) {
    return [
      "Sales & Customers",
      path.endsWith("/edit")
        ? "Edit Quotation"
        : "Quotation Details",
    ];
  }

  if (path.startsWith("/vendor/enquiries/")) {
    return ["Sales & Customers", "Enquiry Details"];
  }

  if (path.startsWith("/vendor/customers/")) {
    return ["Sales & Customers", "Customer Details"];
  }

  if (path.startsWith("/vendor/packages/")) {
    return [
      "Packages",
      path.endsWith("/edit")
        ? "Edit Package"
        : "Package Details",
    ];
  }

  if (path.startsWith("/vendor/bookings/")) {
    return ["Operations", "Booking Details"];
  }

  if (path.startsWith("/vendor/trips/")) {
    return ["Operations", "Trip Details"];
  }

  if (path.startsWith("/vendor/reports/")) {
    return ["Finance & Insights", "Reports & Analytics"];
  }

  if (path.startsWith("/vendor/support/")) {
    return ["Engagement", "Support"];
  }

  return ["Management", "Vendor Portal"];
}

export default function VendorNavbar({
  onMenuClick,
  vendor,
  unreadNotifications = 0,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] =
    useState(false);

  const [imageError, setImageError] = useState(false);

  const profileRef = useRef(null);
  const notificationsRef = useRef(null);

  const profileButtonRef = useRef(null);
  const notificationButtonRef = useRef(null);

  const [category, currentTitle] = getPageInformation(
    location.pathname
  );


  const isDashboard =
    location.pathname === "/vendor" ||
    location.pathname === "/vendor/dashboard";

  const vendorName = String(
    vendor?.businessName ||
      vendor?.business_name ||
      vendor?.name ||
      vendor?.vendorName ||
      "Travel Vendor"
  ).trim() || "Travel Vendor";

  const vendorEmail = vendor?.email || vendor?.emailId || vendor?.email_id || vendor?.businessEmail || vendor?.contactEmail || vendor?.user?.email || "";
  const accountType = vendor?.accountType || vendor?.vendorType || "Business Account";
  const profileSubtitle = vendorEmail || accountType;

  const profileImage =
    vendor?.profileImage ||
    vendor?.logo ||
    vendor?.avatar ||
    "";

  const initial =
    vendorName.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "V";

  const unreadCount = Math.max(
    0,
    Math.floor(Number(unreadNotifications) || 0)
  );

  useEffect(() => {
    setImageError(false);
  }, [profileImage]);

  // Close dropdowns when navigating
  useEffect(() => {
    setProfileOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname]);

  // Outside click and Escape key handling
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }

      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(event.target)
      ) {
        setNotificationsOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key !== "Escape") return;

      if (profileOpen) {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }

      if (notificationsOpen) {
        setNotificationsOpen(false);
        notificationButtonRef.current?.focus();
      }
    }

    document.addEventListener(
      "pointerdown",
      handleClickOutside
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleClickOutside
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [profileOpen, notificationsOpen]);

  function handleSearch(event) {
    event.preventDefault();

    const query = search.trim();

    if (!query) return;

    navigate(
      `/vendor/bookings?search=${encodeURIComponent(query)}`
    );

    setSearch("");
  }

  function handleNavigation(path) {
    setProfileOpen(false);
    setNotificationsOpen(false);
    navigate(path);
  }

  function handleLogout() {
    setProfileOpen(false);
    setNotificationsOpen(false);

    clearVendorSession();

    navigate("/login", {
      replace: true,
    });
  }

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white">
      <div className="flex h-[79px] items-center justify-between gap-3 px-3 sm:px-5 lg:px-7">

        {/* Left Section */}
        <div className="flex min-w-0 flex-1 items-center gap-3">

          {/* Mobile Menu */}
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 lg:hidden"
          >
            <Menu size={20} />
          </button>

          {/* Current module */}
          <div className="min-w-0">
            <div className="hidden items-center gap-1.5 text-xs font-medium sm:flex">
              <span className="shrink-0 text-slate-400">Vendor Portal</span>
              <ChevronRight size={13} className="shrink-0 text-slate-300" />
              <span className="truncate text-[#8000a8]">{category}</span>
            </div>
            <h1 className="mt-0.5 truncate text-base font-bold tracking-tight text-slate-900 sm:text-2xl">{currentTitle}</h1>
          </div>
        </div>

        {/* Right Section */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3 lg:gap-5">

          {/* Dashboard Booking Search */}
          {isDashboard && (
            <form
              onSubmit={handleSearch}
              className="hidden h-11 w-56 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-violet-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-violet-100 xl:flex 2xl:w-80"
            >
              <Search
                size={17}
                className="shrink-0 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search bookings..."
                aria-label="Search bookings"
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="rounded-md p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                >
                  <X size={14} />
                </button>
              )}
            </form>
          )}

          {/* Notifications */}
          <div
            className="relative"
            ref={notificationsRef}
          >
            <button
              ref={notificationButtonRef}
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setNotificationsOpen(
                  (previous) => !previous
                );
              }}
              aria-label={`Notifications, ${unreadCount} unread`}
              aria-expanded={notificationsOpen}
              className={`relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                notificationsOpen
                  ? "bg-purple-50 text-[#8000a8]"
                  : "text-slate-600 hover:bg-purple-50 hover:text-[#8000a8]"
              }`}
            >
              <Bell size={19} strokeWidth={1.8} />

              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border border-white bg-rose-500" aria-hidden="true" />
              )}
            </button>

            {/* Notification Dropdown */}
            {notificationsOpen && (
              <div className="fixed right-3 top-[86px] z-50 w-[calc(100vw-24px)] max-w-[340px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 sm:absolute sm:right-0 sm:top-[calc(100%+14px)] sm:w-[340px]">

                {/* Dropdown Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        Notifications
                      </h2>

                      {unreadCount > 0 && (
                        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">
                          {unreadCount} new
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      Stay updated with your business
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setNotificationsOpen(false)
                    }
                    aria-label="Close notifications"
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X size={17} />
                  </button>
                </div>

                {/* Notification Summary */}
                <div className="px-4 py-6">
                  <div className="flex flex-col items-center text-center">

                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
                      <Bell size={23} />
                    </span>

                    <h3 className="mt-3 text-sm font-semibold text-slate-800">
                      {unreadCount > 0
                        ? `You have ${unreadCount} unread ${
                            unreadCount === 1
                              ? "notification"
                              : "notifications"
                          }`
                        : "You're all caught up"}
                    </h3>

                    <p className="mt-1 max-w-60 text-xs leading-5 text-slate-500">
                      Visit the notifications page to
                      view your business updates.
                    </p>
                  </div>
                </div>

                {/* Dropdown Footer */}
                <div className="border-t border-slate-100 bg-slate-50/60 p-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/vendor/notifications"
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#8000a8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#69008c]"
                  >
                    View all notifications
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>


          {/* Profile Section */}
          <div
            className="relative"
            ref={profileRef}
          >
            <button
              ref={profileButtonRef}
              type="button"
              onClick={() => {
                setNotificationsOpen(false);
                setProfileOpen(
                  (previous) => !previous
                );
              }}
              aria-label="Toggle account options"
              aria-expanded={profileOpen}
              className={`flex items-center gap-2 rounded-xl p-1.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:gap-3 ${
                profileOpen
                  ? "bg-violet-50"
                  : "hover:bg-slate-50"
              }`}
            >
              {/* Avatar */}
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-purple-100 text-sm font-semibold text-[#8000a8]">
                {profileImage && !imageError ? (
                  <img
                    src={profileImage}
                    alt=""
                    onError={() =>
                      setImageError(true)
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initial
                )}
              </span>

              {/* Vendor Details */}
              <span className="hidden min-w-0 text-left sm:block">
                <span className="block max-w-[120px] truncate text-sm font-semibold text-slate-900 lg:max-w-[190px]">
                  {vendorName}
                </span>

                <span className="mt-0.5 block max-w-[120px] truncate text-xs font-normal text-slate-400 lg:max-w-[190px]">
                  {profileSubtitle}
                </span>
              </span>

              <ChevronDown
                size={15}
                className={`hidden shrink-0 text-slate-400 transition-transform duration-200 sm:block ${
                  profileOpen
                    ? "rotate-180"
                    : ""
                }`}
              />
            </button>

            {/* Profile Dropdown */}
            {profileOpen && (
              <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-[260px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">

                {/* Account Header */}
                <div className="border-b border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-3">

                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-purple-50 text-lg font-bold text-[#8000a8]">
                      {profileImage && !imageError ? (
                        <img
                          src={profileImage}
                          alt=""
                          onError={() =>
                            setImageError(true)
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initial
                      )}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {vendorName}
                      </p>

                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {profileSubtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Account Options */}
                <div className="space-y-1 p-2">
                  <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Manage Account
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/vendor/business-profile"
                      )
                    }
                    className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-violet-50 hover:text-violet-800"
                  >
                    <UserRound
                      size={17}
                      className="text-slate-500 group-hover:text-violet-700"
                    />

                    <span className="flex-1">
                      Business Profile
                    </span>

                    <ChevronRight
                      size={14}
                      className="text-slate-400"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/vendor/settings"
                      )
                    }
                    className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-violet-50 hover:text-violet-800"
                  >
                    <Settings
                      size={17}
                      className="text-slate-500 group-hover:text-violet-700"
                    />

                    <span className="flex-1">
                      Security & Settings
                    </span>

                    <ChevronRight
                      size={14}
                      className="text-slate-400"
                    />
                  </button>
                </div>

                {/* Logout */}
                <div className="border-t border-slate-100 p-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut size={17} />
                    Logout
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}