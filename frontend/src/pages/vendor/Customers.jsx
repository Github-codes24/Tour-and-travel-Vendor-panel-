import { useLocation, useNavigate } from "react-router-dom";
import { CircleCheck, Clock3, Repeat2, UserPlus, Users } from "lucide-react";
import {
  SalesFilters, SalesError, SalesPagination, SalesSummary, SalesTabs, ViewDetailsLink,
} from "../../components/vendor/SalesList";
import { Button, EmptyState, StatusBadge } from "../../components/vendor/ui";
import { contactLinks } from "../../data/customers";
import { money } from "../../data/customerPayments";
import useCustomers from "../../data/useCustomers";
import { formatDate } from "../../utils/formatters";

const tabs = ["All Customers", "Pending Payments", "Fully Paid"];
const types = ["New", "Repeat"];
const defaults = { tab: tabs[0], query: "", type: "", page: 1 };
const columns = ["Customer ID", "Customer Name", "Email Address", "Total Bookings", "Total Amount", "Pending Amount", "Action"];

function matchesTab(row, tab) {
  if (tab === tabs[1]) return row.hasPending;
  if (tab === tabs[2]) return row.fullyPaid;
  return true;
}

export default function Customers() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const demo = state?.demo === true || import.meta.env.DEV;
  const { customers = [], loading, pendingPayments, error, issues, retry } = useCustomers(undefined, demo);
  const pending = loading || pendingPayments;
  const type = types.includes(state?.type) ? state.type : "";
  const tab = !issues.payments && tabs.includes(state?.tab) ? state.tab : tabs[0];
  const query = typeof state?.query === "string" ? state.query : "";
  const pageSize = [5, 10, 20].includes(state?.pageSize) ? state.pageSize : 5;
  const selected = tab !== tabs[0] ? tab : `${type || "Total"} Customers`;

  // Store filters on the list history entry, keeping contact searches out of URLs.
  function updateList(changes) {
    navigate(".", { replace: true, state: { demo, type, tab, query, pageSize, page: 1, ...changes } });
  }

  function selectCard(label) {
    const nextType = types.find((item) => label === `${item} Customers`);
    updateList({ ...defaults, type: nextType || "", tab: tabs.includes(label) ? label : tabs[0] });
  }

  const cards = [
    { label: "Total Customers", value: customers.length, icon: Users, tone: "bg-violet-100 text-violet-700" },
    { label: "New Customers", value: customers.filter((row) => row.type === "New").length, icon: UserPlus, tone: "bg-blue-100 text-blue-700" },
    { label: "Repeat Customers", value: customers.filter((row) => row.type === "Repeat").length, icon: Repeat2, tone: "bg-indigo-100 text-indigo-700" },
    ...tabs.slice(1).map((label, index) => ({
      label, disabled: Boolean(issues.payments),
      value: pending || issues.payments ? "—" : customers.filter((row) => matchesTab(row, label)).length,
      icon: index ? CircleCheck : Clock3,
      tone: index ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700",
    })),
  ];

  const search = query.trim().toLowerCase();
  const matches = customers.filter((row) => (!type || row.type === type) &&
    [row.id, row.name, row.mobile, row.email].some((field) => String(field ?? "").toLowerCase().includes(search)));
  const counts = Object.fromEntries(tabs.map((label) => [label, loading || error || ((pendingPayments || issues.payments) && label !== tabs[0])
    ? "—" : matches.filter((row) => matchesTab(row, label)).length]));
  const filtered = matches.filter((row) => matchesTab(row, tab));
  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Number.isSafeInteger(state?.page) ? Math.max(1, Math.min(state.page, lastPage)) : 1;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const ready = !loading && !error && !(pendingPayments && tab !== tabs[0]);

  return (
    <div className="space-y-6">
      <SalesSummary
        title="Customers"
        description="Manage customers, bookings and payment information."
        action={import.meta.env.DEV && (
          <div className="flex items-center gap-3">
            {demo && <StatusBadge status="Demo data" tone="violet" />}
            <Button variant="secondary" onClick={() => updateList({ ...defaults, demo: !demo })}>
              {demo ? "View live data" : "Preview demo data"}
            </Button>
          </div>
        )}
        cards={loading || error ? cards.map((card) => ({ ...card, value: "—" })) : cards}
        selected={selected}
        onSelect={selectCard}
      />
      {error && <SalesError error="Unable to load customer bookings." retry={retry} />}
      {issues.sales && <SalesError error={issues.sales} retry={retry} />}
      {issues.payments && <SalesError error="Payment balances and filters are unavailable." retry={retry} />}
      <SalesTabs
        label="Customer payment filters"
        tabs={tabs}
        counts={counts}
        value={tab}
        disabled={issues.payments ? tabs.slice(1) : []}
        onChange={(tab) => updateList({ tab })}
      />
      <section aria-label="Customer list" aria-busy={Boolean(pending)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SalesFilters
          searchLabel="Search customers by ID, name, mobile or email"
          placeholder="Search ID, name, mobile or email"
          query={query}
          onSearch={(query) => updateList({ query })}
          filterLabel="Customer type"
          allLabel="All Types"
          options={types}
          value={type}
          onFilter={(type) => updateList({ type })}
          onReset={() => updateList(defaults)}
        />
        <div className="@container">
          {pageRows.length || !ready ? (
            <table aria-label="Customers" className="w-full table-fixed text-left text-sm text-slate-700 @max-[56rem]:block">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 @max-[56rem]:sr-only">
                <tr>
                  {columns.map((label) => (
                    <th key={label} scope="col" className="px-3 py-3 first:w-[12%] nth-3:w-[20%] last:w-32 last:text-center">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 @max-[56rem]:block">
                {pageRows.map((row) => <CustomerRow key={row.id} customer={row} />)}
              </tbody>
            </table>
          ) : (
            <div role="status">
              <EmptyState title={customers.length ? "No matching customers" : "No linked customers yet"}
                text={customers.length ? "Try another search or reset the filters." : "Customers appear after a confirmed booking with you that includes their customer ID."} />
            </div>
          )}
        </div>
        {ready && <SalesPagination count={filtered.length} page={page} pageSize={pageSize}
          onPageChange={(page) => updateList({ page })}
          onPageSizeChange={(pageSize) => updateList({ pageSize })} />}
      </section>
    </div>
  );
}

function CustomerRow({ customer }) {
  const { id, name, type, mobile, email, bookings, last, amount, paid, pending, fullyPaid } = customer;
  const links = contactLinks(customer);
  const cell = "min-w-0 [overflow-wrap:anywhere] @min-[56rem]:px-3 @min-[56rem]:py-4";
  const label = "mb-1 block text-xs text-slate-500 @min-[56rem]:hidden";
  return (
    <tr className="items-start gap-3 py-4 tabular-nums transition hover:bg-violet-50/50 @max-[56rem]:grid @max-[56rem]:grid-cols-2 @min-[32rem]:grid-cols-3">
      <td className={cell}>
        <div className="flex flex-col items-start gap-1">
          <span className="font-medium text-slate-600">{id}</span>
          <StatusBadge status={type} tone={type === "New" ? "violet" : "blue"} />
        </div>
      </td>
      <td className={`${cell} col-span-2 @min-[32rem]:col-span-1`}>
        <p className="font-semibold text-slate-900">{name || "—"}</p>
        {mobile && <p className="mt-1 text-xs text-slate-500">
          {links.call ? <a className="hover:text-violet-700 hover:underline" href={links.call}>{mobile}</a> : mobile}
        </p>}
      </td>
      <td className={`${cell} col-span-2 @min-[32rem]:col-span-3`}>
        {links.email ? <a className="hover:text-violet-700 hover:underline" href={links.email}>{email}</a> : email || "—"}
      </td>
      <td className={cell}>
        <span className={label}>Total Bookings</span>
        {bookings}
        <p className="mt-1 text-xs text-slate-500">Last {formatDate(last)}</p>
      </td>
      <td className={cell}>
        <span className={label}>Total Amount</span>
        {money(amount)}
        <p className="mt-1 text-xs text-slate-500">Paid {money(paid)}</p>
      </td>
      <td className={cell}>
        <span className={label}>Pending Amount</span>
        <span className={`font-semibold ${pending > 0 ? "text-amber-700" : fullyPaid ? "text-emerald-700" : "text-slate-500"}`}>
          {money(pending)}
        </span>
      </td>
      <td className="col-start-2 row-start-1 justify-self-end text-center @min-[32rem]:col-start-3">
        <ViewDetailsLink to={`/vendor/customers/${encodeURIComponent(id)}`} label="View Details" id={id} state={{ fromCustomers: true }} />
      </td>
    </tr>
  );
}
