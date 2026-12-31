import { formatCompactCurrency, formatDate, formatNumber, formatPercent } from "../../../utils/formatters";
import { toDateKey } from "../../../utils/dateUtils";
import * as api from "../../../services/vendorReportsService";

const money = (value, currency = "INR") => {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(value || 0);
  } catch {
    return `${currency} ${formatNumber(value || 0)}`;
  }
};
const cap = (text) => (text ? text[0].toUpperCase() + text.slice(1) : "Unknown");
const num = (header, key) => ({ header, align: "right", render: (row) => formatNumber(row[key] ?? 0) });
const text = (header, render) => ({ header, render });
const amount = (header, key) => ({ header, align: "right", render: (row) => money(row[key], row.currency) });

// Daily rows are charted by month once there are too many days to read.
function series(rows, valueKey) {
  const byMonth = rows.length > 31;
  const totals = new Map();
  rows.forEach((row) => {
    const key = byMonth ? row.date.slice(0, 7) : row.date;
    totals.set(key, (totals.get(key) || 0) + (row[valueKey] || 0));
  });
  return [...totals].map(([key, value]) => ({
    key, value,
    label: byMonth ? key : key.slice(5),
    title: byMonth ? key : formatDate(key),
  }));
}
// One chart per currency, so different currencies are never added together.
function trendCharts(title, rows, valueKey, isMoney = true) {
  const currencies = [...new Set(rows.map((row) => row.currency))];
  return (currencies.length ? currencies : ["INR"]).map((currency) => ({
    type: "bar",
    title: currencies.length > 1 ? `${title} (${currency})` : title,
    data: series(rows.filter((row) => row.currency === currency), valueKey),
    format: isMoney ? (value) => money(value, currency) : formatNumber,
    formatAxis: isMoney && currency === "INR" ? formatCompactCurrency : formatNumber,
  }));
}
const flat = (rows = []) => rows.map(({ _id, ...rest }) => ({ ..._id, ...rest }));

export const VIEWS = {
  overview: {
    title: "Overview", dated: false, load: api.getReportOverview,
    build: (d) => {
      const b = d.bookings || {};
      const payouts = Object.entries(d.payouts || {}).map(([status, value]) => ({ status, ...value }));
      return {
        stats: [
          ["Total bookings", formatNumber(b.total ?? 0)],
          ["Total sales", money(b.totalSales), "Confirmed and completed, all currencies together"],
          ["Total packages", formatNumber(d.tours?.total ?? 0)],
          ["Average rating", d.reviews?.total ? `${d.reviews.averageRating} / 5` : "No reviews", `${d.reviews?.total ?? 0} reviews`],
        ],
        charts: [{ type: "donut", title: "Booking status", data: ["inquiry", "confirmed", "completed", "cancelled"].map((s) => ({ key: s, label: cap(s), value: b[s] || 0 })) }],
        tables: [{ title: "Payouts", rows: payouts, columns: [text("Status", (r) => cap(r.status)), num("Requests", "count"), amount("Amount", "amount")] }],
      };
    },
  },
  sales: {
    title: "Sales report", dated: true, load: api.getSalesReport,
    build: (d) => {
      const rows = flat(d);
      return {
        stats: [["Bookings sold", formatNumber(rows.reduce((t, r) => t + r.totalBookings, 0))]],
        charts: trendCharts("Sales trend", rows, "totalSales"),
        tables: [{ title: "Sales by day", rows, columns: [text("Date", (r) => formatDate(r.date)), text("Currency", (r) => r.currency), num("Bookings", "totalBookings"), amount("Sales", "totalSales")] }],
      };
    },
  },
  "booking-reports": {
    title: "Booking analytics", dated: true, load: api.getBookingReport,
    build: (d) => {
      const trend = (d.bookingTrends || []).map((r) => ({ ...r, date: r._id, currency: "INR" }));
      const donut = (title, data = {}) => ({ type: "donut", title, data: Object.entries(data).map(([k, v]) => ({ key: k, label: cap(k), value: v })) });
      return {
        stats: [
          ["Total bookings", formatNumber(d.totalBookings ?? 0)],
          ["Travellers", formatNumber(d.travelers?.total ?? 0), "All statuses"],
          ["Average per booking", d.travelers?.average ?? 0],
          ...(d.bookingValue || []).map((v) => [`Booking value (${v._id})`, money(v.totalBookingValue, v._id), "All statuses"]),
        ],
        charts: [...trendCharts("Booking trend", trend, "totalBookings", false), donut("Booking status", d.bookingStatus), donut("Payment status", d.paymentStatus)],
        tables: [{ title: "Bookings by day", rows: trend, columns: [text("Date", (r) => formatDate(r.date)), num("Bookings", "totalBookings"), num("Travellers", "totalTravelers")] }],
      };
    },
  },
  earnings: {
    title: "Revenue report", dated: true, load: api.getRevenueReport,
    build: (d) => {
      const rows = flat(d.revenueTrends);
      return {
        stats: (d.revenueSummary?.length ? d.revenueSummary : [{ _id: "INR" }]).map((s) => [`Revenue (${s._id})`, money(s.totalRevenue, s._id), `${s.totalPayments ?? 0} captured online payments`]),
        charts: trendCharts("Revenue trend", rows, "totalRevenue"),
        tables: [{ title: "Revenue by day", rows, columns: [text("Date", (r) => formatDate(r.date)), text("Currency", (r) => r.currency), num("Payments", "totalPayments"), amount("Revenue", "totalRevenue")] }],
      };
    },
  },
  packages: {
    title: "Package performance", dated: true, load: api.getPackagePerformance,
    build: (d) => {
      const rows = d.packagePerformance || [];
      return {
        stats: [["Packages", formatNumber(d.totalPackages ?? 0)], ["Bookings", formatNumber(d.totalBookings ?? 0)]],
        charts: [{ type: "hbar", title: "Most booked packages", data: (d.mostPopularTours || []).filter((t) => t.totalBookings > 0).map((t) => ({ key: t.tourId, label: t.title, value: t.totalBookings })) }],
        tables: [{ title: "All packages", rows, columns: [
          text("Package", (r) => r.title), text("Destination", (r) => r.destination), text("Status", (r) => cap(r.status)),
          num("Bookings", "totalBookings"), num("Travellers", "totalTravelers"),
          { header: "Sales", align: "right", render: (r) => r.sales?.map((s) => money(s.amount, s.currency)).join(", ") || "—" },
        ] }],
      };
    },
  },
  customers: {
    title: "Customer insights", dated: true, load: api.getCustomerInsights,
    build: (d) => {
      const rows = d.customers || [];
      return {
        stats: [
          ["Customers", formatNumber(d.totalCustomers ?? 0)],
          ["One-time customers", formatNumber(d.newCustomers ?? 0), "One booking in this period"],
          ["Repeat customers", formatNumber(d.repeatCustomers ?? 0)],
          ["Repeat rate", d.totalCustomers ? formatPercent((d.repeatCustomers / d.totalCustomers) * 100) : "—"],
        ],
        charts: [{ type: "donut", title: "One-time and repeat", data: [{ key: "n", label: "One-time", value: d.newCustomers || 0 }, { key: "r", label: "Repeat", value: d.repeatCustomers || 0 }] }],
        tables: [{ title: "Customers", rows, columns: [
          text("Customer", (r) => r.customerName || "—"), num("Bookings", "totalBookings"), num("Travellers", "totalTravelers"),
          { header: "Booking value", align: "right", render: (r) => (r.currencies?.length > 1 ? "Mixed currencies" : money(r.totalBookingValue, r.currencies?.[0])) },
          text("Last booking", (r) => formatDate(toDateKey(r.lastBookingDate))),
        ] }],
      };
    },
  },
  expenses: {
    title: "Expense report", dated: true, load: api.getExpensesReport,
    build: (d) => {
      const summary = flat(d.expenseSummary);
      const trend = flat(d.expenseTrends);
      const currencies = [...new Set(summary.map((r) => r.currency))];
      return {
        stats: [["Expense records", formatNumber(d.totalExpenseRecords ?? 0)],
          ...currencies.map((c) => [`Total expenses (${c})`, money(summary.filter((r) => r.currency === c).reduce((t, r) => t + r.totalExpenses, 0), c)])],
        charts: [
          ...(currencies.length ? currencies : ["INR"]).map((c) => ({ type: "hbar", title: `Expenses by category (${c})`, format: (v) => money(v, c), data: summary.filter((r) => r.currency === c).map((r) => ({ key: r.category, label: cap(r.category), value: r.totalExpenses })) })),
          ...trendCharts("Expense trend", trend, "totalExpenses"),
        ],
        tables: [{ title: "Expenses by category", rows: summary, columns: [text("Category", (r) => cap(r.category)), text("Currency", (r) => r.currency), num("Records", "totalRecords"), amount("Amount", "totalExpenses")] }],
      };
    },
  },
  "profit-loss": {
    title: "Profit & Loss report", dated: true, load: api.getProfitLossReport,
    build: (d) => {
      const rows = d.profitLoss || [];
      return {
        stats: rows.flatMap((r) => [
          [`Revenue (${r.currency})`, money(r.totalRevenue, r.currency)],
          [`Expenses (${r.currency})`, money(r.totalExpenses, r.currency)],
          [`Net ${r.status} (${r.currency})`, money(r.netProfit, r.currency)],
          [`Profit margin (${r.currency})`, r.totalRevenue > 0 ? formatPercent(r.profitMargin) : "—"],
        ]),
        charts: [],
        tables: [{ title: "Profit and loss", rows, columns: [text("Currency", (r) => r.currency), amount("Revenue", "totalRevenue"), amount("Expenses", "totalExpenses"), amount("Net", "netProfit"), text("Result", (r) => cap(r.status))] }],
      };
    },
  },
};
