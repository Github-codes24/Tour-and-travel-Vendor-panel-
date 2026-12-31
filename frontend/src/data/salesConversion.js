import { currentVendorScope, customerIdOf, packageIdOf, recordId } from "../utils/vendorScope";
import { closeFollowUp, readEnquiries } from "./enquiries";
import { readQuotations } from "./quotations";
import { changeStatus, ENQUIRIES, ownedRows, QUOTATIONS, saveRows, storedRows } from "./salesStorage";

// A link must be explicit in either direction. Never infer a sale from a
// matching traveller, customer name, package, date, price or phone number.
function resolve(rows, id, booking) {
  const matches = [...rows.values()].filter((row) =>
    (id && recordId(row.id) === id) || booking.aliases.includes(recordId(row.bookingId)));
  if (matches.length !== 1) return null;
  const [row] = matches;
  if ((id && recordId(row.id) !== id) || (row.bookingId && !booking.aliases.includes(recordId(row.bookingId))) ||
      packageIdOf(row) !== booking.packageId) return null;
  return row;
}

export function reconcileSales(scope, customers) {
  if (!scope || currentVendorScope()?.id !== scope.id) return;
  const enquiries = readEnquiries();
  if (!enquiries || !readQuotations()) throw new Error("Unable to reconcile saved sales.");
  const enquiryRows = storedRows(ENQUIRIES);
  const quoteRows = storedRows(QUOTATIONS);
  const requests = ownedRows(enquiryRows, scope);
  const quotes = ownedRows(quoteRows, scope);
  const valid = new Set(enquiries.map((row) => row.id));
  const at = new Date().toISOString();
  let requestsChanged = false;
  let quotesChanged = false;
  for (const customer of customers) {
    for (const booking of customer.history) {
      if (!booking.verifiedAdvance || !booking.packageId || !["Confirmed", "Completed"].includes(booking.status)) continue;
      const quote = resolve(quotes, booking.quotationId, booking);
      if (booking.quotationId && !quote) continue;
      if (quote && (!["Accepted", "Converted"].includes(quote.status) ||
          (customerIdOf(quote) && customerIdOf(quote) !== customer.id))) continue;
      const linked = recordId(quote?.enquiryId);
      if (linked && booking.enquiryId && linked !== booking.enquiryId) continue;
      const enquiryId = linked || booking.enquiryId;
      const request = resolve(requests, enquiryId, booking);
      if (enquiryId && !request) continue;
      if (request && (!valid.has(recordId(request.id)) || customerIdOf(request) !== customer.id)) continue;
      const convert = (row) => changeStatus({ ...row, bookingId: booking.id, customerId: customer.id },
        "Converted", `Confirmed booking ${booking.id} with verified payment.`, at);
      if (quote && quote.status !== "Converted") {
        const next = convert(quote);
        quoteRows[quoteRows.indexOf(quote)] = next;
        quotes.set(recordId(quote.id), next);
        quotesChanged = true;
      }
      if (request && request.status !== "Converted") {
        const next = closeFollowUp(convert(request), at);
        enquiryRows[enquiryRows.indexOf(request)] = next;
        requests.set(recordId(request.id), next);
        requestsChanged = true;
      }
    }
  }
  if (quotesChanged) saveRows(QUOTATIONS, quoteRows);
  if (requestsChanged) saveRows(ENQUIRIES, enquiryRows);
}
