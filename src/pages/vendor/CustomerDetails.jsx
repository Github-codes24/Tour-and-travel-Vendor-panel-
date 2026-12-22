import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, CalendarDays, CircleCheck, Clock3, ContactRound, IndianRupee,
  Mail, MessageCircle, Phone, Star, Tickets, Wallet,
} from "lucide-react";
import { SalesField, SalesError, SalesTabs, ViewDetailsLink } from "../../components/vendor/SalesList";
import { Button, Card, EmptyState, StatCard, StatusBadge, Table, Td } from "../../components/vendor/ui";
import { contactLinks } from "../../data/customers";
import { money } from "../../data/customerPayments";
import { quotationTones } from "../../data/quotations";
import useCustomers from "../../data/useCustomers";
import { formatDate } from "../../utils/formatters";

const tabs = ["Overview", "Booking History", "Payment History", "Enquiry History", "Quotation History", "Reviews & Ratings"];
const panel = "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

export default function CustomerDetails() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const demo = import.meta.env.DEV && /^DEMO-C\d+$/.test(id);
  const { customer, loading, pendingPayments, pendingReviews, error, issues, retry } = useCustomers(id, demo);
  const tab = tabs.includes(state?.tab) ? state.tab : tabs[0];

  function returnToCustomers() {
    if (state?.fromCustomers) navigate(-1);
    else navigate("/vendor/customers", { replace: true, state: { demo } });
  }

  const historyPending = (tab === "Payment History" && pendingPayments) ||
    (tab === "Reviews & Ratings" && pendingReviews);

  return (
    <div className="space-y-5" aria-busy={Boolean(loading || historyPending)}>
      <Button variant="ghost" onClick={returnToCustomers}>
        <ArrowLeft size={17} /> Back to Customers
      </Button>
      {error ? (
        <SalesError error="Unable to load customer bookings." retry={retry} />
      ) : !customer && !loading ? (
        <section className={panel} role="status">
          <h1 className="text-xl font-bold text-slate-900">Customer not found</h1>
          <p className="mt-2 text-sm text-slate-500">No customer with this ID is available for your account.</p>
        </section>
      ) : (
        <>
          <CustomerHeader customer={customer} id={id} demo={demo} />
          {issues.sales && <SalesError error={issues.sales} retry={retry} />}
          {issues.payments && <SalesError error="Payment history and balances are unavailable." retry={retry} />}
          <SalesTabs
            label="Customer details"
            tabs={tabs}
            value={tab}
            counts={loading ? {} : {
              "Booking History": customer.history.length,
              "Payment History": pendingPayments || issues.payments ? "—" : customer.transactions.length,
              "Enquiry History": issues.enquiries ? "—" : customer.enquiries.length,
              "Quotation History": issues.quotations ? "—" : customer.quotations.length,
              "Reviews & Ratings": pendingReviews || issues.reviews ? "—" : customer.reviews.length,
            }}
            onChange={(tab) => navigate(".", { replace: true, state: { ...state, tab } })}
          />
          {customer && !historyPending && <section aria-label={tab}>
            {tab === "Overview" ? (
              <Overview customer={customer} tripIssue={issues.trips} />
            ) : (
              <History key={tab} customer={customer} tab={tab} issues={issues} retry={retry} />
            )}
          </section>}
        </>
      )}
      <div className="flex justify-end border-t border-slate-200 pt-5">
        <Button variant="secondary" className="rounded-xl px-6" onClick={returnToCustomers}>Cancel</Button>
      </div>
    </div>
  );
}

function CustomerHeader({ customer, id, demo }) {
  const { name = "", since, type, bookings, amount, paid, pending } = customer ?? {};
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <>
      <header className={panel}>
        <p className="text-xs text-slate-500">Vendor Portal / Sales &amp; Customers / Customer Details</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-100 text-xl font-bold text-violet-700">
              {initials || <ContactRound />}
            </span>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{name || "Customer Details"}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                Customer ID {id}
                {type && <StatusBadge status={type} tone={type === "New" ? "violet" : "blue"} />}
                {demo && <StatusBadge status="Demo data" tone="violet" />}
              </div>
            </div>
          </div>
          {since && <p className="flex items-center gap-2 text-sm text-slate-600">
            <CalendarDays size={17} className="text-violet-600" /> Customer Since {formatDate(since)}
          </p>}
        </div>
      </header>
      <div className="@container">
        <div className="grid grid-cols-2 gap-3 @min-[52rem]:grid-cols-4 @min-[60rem]:gap-4 [&>div]:min-w-0 [&>div]:flex-col [&>div]:items-start [&>div]:gap-2 [&>div]:rounded-2xl [&>div]:p-4 [&_p]:max-w-full [&_p]:whitespace-normal [&_p]:[overflow-wrap:anywhere]">
          <StatCard label="Total Bookings" value={bookings ?? "—"} icon={Tickets} />
          <StatCard label="Total Amount" value={money(amount)} icon={IndianRupee} />
          <StatCard label="Paid Amount" value={money(paid)} icon={CircleCheck} />
          <StatCard label="Pending Amount" value={money(pending)} icon={Clock3} />
        </div>
      </div>
    </>
  );
}

function Overview({ customer, tripIssue }) {
  const { id, name, mobile, email, type, since, last, address, city, state, country, history } = customer;
  const contact = contactLinks(customer);
  const trips = (status) => history.filter((row) => row.trip === status).length;
  const heading = (Icon, label) => (
    <span className="flex items-center gap-3">
      <span className="rounded-xl bg-violet-50 p-2.5 text-violet-700"><Icon size={19} /></span>
      {label}
    </span>
  );
  const action = "inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-violet-600";

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Card title={heading(ContactRound, "Customer Information")} className="min-w-0 rounded-2xl">
        <dl className="grid gap-3 sm:grid-cols-2">
          <SalesField label="Customer ID" value={id} />
          <SalesField label="Full Name" value={name} />
          <SalesField label="Mobile Number" value={mobile} />
          <SalesField label="Email Address" value={email} />
          <SalesField label="Customer Type" value={type} />
          <SalesField label="Customer Since" value={formatDate(since)} />
          <SalesField label="Last Booking Date" value={formatDate(last)} />
          {address && <SalesField label="Address" value={address} />}
          {city && <SalesField label="City" value={city} />}
          {state && <SalesField label="State" value={state} />}
          {country && <SalesField label="Country" value={country} />}
        </dl>
        {Object.values(contact).some(Boolean) && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Quick Actions</h3>
            <div className="flex flex-wrap gap-2">
              {contact.call && <a className={action} href={contact.call}><Phone size={15} />Call Customer</a>}
              {contact.email && <a className={action} href={contact.email}><Mail size={15} />Send Email</a>}
              {contact.whatsapp && <a href={contact.whatsapp} target="_blank" rel="noreferrer" className={`${action} border-emerald-200 text-emerald-700 hover:bg-emerald-50`}>
                <MessageCircle size={15} />WhatsApp
              </a>}
            </div>
          </div>
        )}
      </Card>
      <div className="min-w-0 space-y-5">
        <Card title={heading(Tickets, "Booking Overview")} className="rounded-2xl">
          <dl className="space-y-3">
            <Metric label="Total Bookings" value={customer.bookings} />
            <Metric label="Upcoming Trips" value={trips("Scheduled")} />
            <Metric label="Ongoing Trips" value={trips("In Progress")} />
            <Metric label="Completed Trips" value={trips("Completed")} />
            <Metric label="Cancelled Bookings" value={trips("Cancelled")} />
          </dl>
          {tripIssue && <p role="alert" className="mt-3 text-sm text-amber-700">{tripIssue}</p>}
        </Card>
        <Card title={heading(Wallet, "Payment Overview")} className="rounded-2xl">
          <dl className="space-y-3">
            <Metric label="Total Booking Amount" value={money(customer.amount)} />
            <Metric label="Total Paid Amount" value={money(customer.paid)} color="text-emerald-700" />
            <Metric label="Total Pending Amount" value={money(customer.pending)} color={customer.pending > 0 ? "text-amber-700" : undefined} />
            {customer.refund > 0 && <Metric label="Total Refunded Amount" value={money(customer.refund)} />}
          </dl>
          {customer.refund > 0 && <p className="mt-3 text-xs text-slate-500">Totals reflect completed refunds.</p>}
        </Card>
      </div>
    </div>
  );
}

function Metric({ label, value, color = "text-slate-900" }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 text-sm">
      <dt className="text-slate-600">{label}</dt>
      <dd className={`font-semibold tabular-nums ${color}`}>{value}</dd>
    </div>
  );
}

function History({ customer, tab, issues, retry }) {
  const showReviewBooking = customer.reviews.some((row) => row.booking);
  const showResponse = customer.reviews.some((row) => row.response);
  const link = (path, label, id) => (
    <ViewDetailsLink label={label} id={id} to={`/vendor/${path}/${encodeURIComponent(id)}`}
      state={{ fromCustomer: true, customerId: customer.id }} />
  );
  const badge = (status, tone) => status ? <StatusBadge status={status} tone={tone} /> : "—";
  const date = formatDate;
  const definitions = {
    "Booking History": {
      rows: customer.history,
      columns: ["Booking ID", "Package Name", "Booking Date", "Travel Date", "Number of Travellers", "Total Amount", "Paid Amount", "Pending Amount", "Booking Status", "Action"],
      cells: (b) => [b.id, b.packageName, date(b.date), date(b.travel),
        b.travellerNames.length ? <details key="travellers">
          <summary className="cursor-pointer text-violet-700">{b.travellers} travellers</summary>
          {b.travellerNames.map((name, i) => <div key={i}>{name}</div>)}
        </details> : b.travellers, money(b.amount),
        money(b.paid), money(b.pending), badge(b.status), link("bookings", "View Booking", b.id)],
      empty: "No bookings found.",
    },
    "Payment History": {
      rows: customer.transactions, issue: issues.payments,
      columns: ["Transaction ID", "Booking ID", "Payment Date", "Payment Type", "Payment Method", "Amount", "Payment Status"],
      cells: (p) => [p.id, p.bookingId, date(p.date), p.type, p.method, money(p.amount),
        badge(p.status, p.refund ? "violet" : p.status === "Captured" ? "green" : undefined)],
      empty: "No individual payment transactions available.",
    },
    "Enquiry History": {
      rows: customer.enquiries, issue: issues.enquiries,
      columns: ["Enquiry ID", "Package Name", "Enquiry Date", "Next Follow-up Date", "Enquiry Status", "Action"],
      cells: (e) => [e.id, e.packageName, date(e.date), date(e.follow),
        badge(e.status, { New: "violet", Contacted: "blue", "Follow-up": "amber", Converted: "green" }[e.status]),
        link("enquiries", "View Enquiry", e.id)],
      empty: "No linked enquiries found.",
    },
    "Quotation History": {
      rows: customer.quotations, issue: issues.quotations,
      columns: ["Quotation ID", "Package Name", "Created Date", "Valid Until", "Quotation Amount", "Quotation Status", "Action"],
      cells: (q) => [q.id, q.packageName, date(q.date), date(q.valid), money(q.amount),
        badge(q.status, quotationTones[q.status]), link("quotations", "View Quotation", q.id)],
      empty: "No linked quotations found.",
    },
    "Reviews & Ratings": {
      rows: customer.reviews, issue: issues.reviews,
      columns: ["Package Name", ...(showReviewBooking ? ["Booking ID"] : []),
        "Rating", "Review Comment", "Review Date", ...(showResponse ? ["Vendor Response"] : [])],
      cells: (r) => [r.packageName, ...(showReviewBooking ? [r.booking] : []),
        r.rating && <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold">
          <Star size={15} className="fill-amber-400 text-amber-500" /> {r.rating}/5
        </span>, r.comment, date(r.date), ...(showResponse ? [r.response] : [])],
      empty: "No linked reviews found.",
    },
  };
  const { rows, columns, cells, empty, issue } = definitions[tab];
  if (issue) return tab === "Payment History" ? null : <SalesError error={issue} retry={retry} />;

  return (
    <div className="@container rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="sr-only">{tab}</h2>
      {!rows.length ? <EmptyState title={empty} /> : (
        <div className="[&_thead]:bg-slate-50 [&_th]:whitespace-normal [&_th]:px-3 @max-[48rem]:[&_table]:block @max-[48rem]:[&_table]:min-w-0 @max-[48rem]:[&_thead]:sr-only @max-[48rem]:[&_tbody]:block">
          <Table columns={columns}>
            {rows.map((row) => (
              <tr key={row.key || row.id} className="gap-3 transition hover:bg-violet-50/50 @max-[48rem]:grid @max-[48rem]:grid-cols-2 @max-[48rem]:py-4">
                {cells(row).map((value, index) => (
                  <Td key={columns[index]} className="min-w-0 whitespace-pre-wrap px-3 tabular-nums [overflow-wrap:anywhere] @max-[48rem]:p-0 @min-[48rem]:min-w-24">
                    <span className="mb-1 block text-xs text-slate-500 @min-[48rem]:hidden">{columns[index]}</span>
                    {value === "" || value == null ? "—" : value}
                  </Td>
                ))}
              </tr>
            ))}
          </Table>
        </div>
      )}
    </div>
  );
}
