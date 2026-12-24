import packages from "./Package";
import { addDays, todayKey } from "../utils/dateUtils";
import { currentVendorScope } from "../utils/vendorScope";

const CUSTOMER_DEMO_STATE = "safar2you.vendor.customer-demo.v1";

function demoState(vendorId) {
  try {
    const all = JSON.parse(window.localStorage.getItem(CUSTOMER_DEMO_STATE) || "{}");
    return all[vendorId] || { overrides: {}, deleted: [] };
  } catch {
    return { overrides: {}, deleted: [] };
  }
}

function saveDemoState(vendorId, state) {
  const all = JSON.parse(window.localStorage.getItem(CUSTOMER_DEMO_STATE) || "{}");
  all[vendorId] = state;
  window.localStorage.setItem(CUSTOMER_DEMO_STATE, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent("customer-demo-updated", { detail: { vendorId } }));
}

export function updateDemoCustomer(vendorId, customerId, fields) {
  const state = demoState(vendorId);
  state.overrides = { ...state.overrides, [customerId]: { ...state.overrides[customerId], ...fields } };
  saveDemoState(vendorId, state);
}

export function deleteDemoCustomer(vendorId, customerId) {
  const records = customerDemo(vendorId, false);
  const linked = records && [
    ...(records.bookings || []).filter((row) => row.customerId === customerId),
    ...(records.enquiries || []).filter((row) => row.customerId === customerId),
    ...(records.quotations || []).filter((row) => row.customerId === customerId),
  ].length > 0;
  if (linked) return { ok: false, message: "This customer cannot be deleted because they have linked bookings, payments, enquiries, or quotations." };
  const state = demoState(vendorId);
  state.deleted = [...new Set([...(state.deleted || []), customerId])];
  saveDemoState(vendorId, state);
  return { ok: true };
}

// Development preview only. Derive the list and totals from these bookings
// through the same aggregation as live accounts, without writing to storage.
export function customerDemo(vendorId, applyState = true) {
  if (!vendorId) return null;
  const samples = [
    // Name, city, travellers, outstanding amount, previous trip
    ["Ananya Deshmukh", "Pune", 2, 36000, true],
    ["Aarav Kulkarni", "Mumbai", 3, 0, false],
    ["Meera Joshi", "Nashik", 2, 0, true],
    ["Kabir Patil", "Nagpur", 4, 25000, false],
    ["Isha Shah", "Thane", 1, 12000, false],
    ["Rohan Naik", "Kolhapur", 2, 0, true],
    ["Sai Jadhav", "Pune", 3, 18000, true],
    ["Aditi More", "Mumbai", 1, 0, false],
    ["Pranav Rao", "Navi Mumbai", 2, 42000, false],
    ["Nisha Pawar", "Satara", 4, 0, true],
    ["Arjun Shinde", "Nagpur", 2, 0, false],
    ["Tanvi Bhosale", "Solapur", 3, 0, false],
  ];
  const bookings = [], enquiries = [], quotations = [], reviews = [];
  const today = todayKey();
  const day = (offset) => addDays(today, offset);

  samples.forEach(([name, city, count, pending, repeat], index) => {
    const number = 101 + index;
    const customerId = `DEMO-C${number}`;
    const email = `${name.toLowerCase().replace(" ", ".")}@example.com`;
    const mobile = `0000000${number}`;
    const account = { vendorId, customerId, customerName: name, customerEmail: email,
      customerPhone: mobile, customerAddress: { city, state: "Maharashtra", country: "India" } };

    function book(serial, pkg, booked, travel, status, balance) {
      const id = `DEMO-B${serial}`;
      const total = pkg.price * count;
      const paid = total - balance;
      const advance = Math.min(paid, Math.round(total * 0.3));
      const transaction = (type, amount, date) => ({
        id: `DEMO-${type[0]}${serial}`, type, amount, createdAt: day(date),
        status: type === "Refund" ? "completed" : "captured",
        method: type === "Balance" ? "Card" : "UPI",
      });
      const payments = [transaction("Advance", advance, booked)];
      if (paid > advance) payments.push(transaction("Balance", paid - advance, booked + 1));
      if (status === "cancelled") payments.push(transaction("Refund", total, booked + 4));
      const booking = {
        ...account, id, isDemo: true, status, createdAt: day(booked), travelDate: day(travel),
        packageId: String(pkg.id), packageName: pkg.title, destination: pkg.destination, totalAmount: total, payments,
        travelers: count, travellers: Array.from({ length: count }, (_, i) => ({
          name: i ? `Guest ${i}` : name, type: "Adult",
        })),
      };
      bookings.push(booking);
      return booking;
    }

    const booked = -2 - index * 2;
    const booking = book(number, packages[index % 2], booked, index === 1 ? 0 : 14 + index, "confirmed", pending);
    if (repeat) {
      const previous = book(number + 100, packages[1 - index % 2], booked - 95, booked - 60, "completed", 0);
      reviews.push({
        vendorId, customerId, id: `DEMO-R${number}`, bookingId: previous.id,
        createdAt: day(booked - 51), rating: index % 2 ? 4 : 5,
        comment: index % 2 ? "We loved the itinerary. The airport pickup could be earlier." :
          "Our guide was helpful and every transfer was on time.",
        response: "Thank you for sharing your experience with us!",
      });
    }
    if (index === 0) book(number + 200, packages[0], -48, -25, "cancelled", 0);
    if (index % 3 !== 1) {
      const sale = {
        vendorId, customerId, customer: name, email, mobile, city, bookingId: booking.id,
        packageId: booking.packageId, package: booking.packageName, travellers: count, date: booking.travelDate, status: "Converted",
      };
      const enquiryId = `DEMO-E${number}`;
      booking.enquiryId = enquiryId;
      booking.quotationId = `DEMO-Q${number}`;
      enquiries.push({ ...sale, id: enquiryId, created: day(booked - 6), message: "Please share the itinerary and package price." });
      quotations.push({ ...sale, id: `DEMO-Q${number}`, enquiryId, created: day(booked - 4),
        valid: day(booked + 1), amount: booking.totalAmount });
    }
  });
  if (!applyState) return { bookings, enquiries, quotations, reviews };
  const state = demoState(vendorId);
  const deleted = new Set(state.deleted || []);
  const overrides = state.overrides || {};
  const apply = (row) => {
    const override = overrides[row.customerId];
    if (!override) return row;
    return {
      ...row,
      customerName: override.name ?? row.customerName,
      customerPhone: override.mobile ?? row.customerPhone,
      customerEmail: override.email ?? row.customerEmail,
      customerAddress: { ...(row.customerAddress || {}), line1: override.address ?? row.customerAddress?.line1 },
    };
  };
  const keep = (row) => !deleted.has(row.customerId);
  return {
    bookings: bookings.filter(keep).map(apply),
    enquiries: enquiries.filter(keep).map(apply),
    quotations: quotations.filter(keep).map(apply),
    reviews: reviews.filter(keep).map(apply),
  };
}

export function demoDetail(id, collection) {
  if (!/^DEMO-[BEQ]\d+$/.test(id)) return null;
  return customerDemo(currentVendorScope()?.id)?.[collection].find((row) => row.id === id);
}
