import { money, paise } from "../../data/customerPayments";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  FileText,
  PencilLine,
  Plus,
  Send,
} from "lucide-react";
import {
  SalesFilters,
  SalesPagination,
  SalesTabs,
  ViewDetailsLink,
} from "../../components/vendor/SalesList";
import { Notice, StatusBadge } from "../../components/vendor/ui";
import { quotationTones, readQuotations } from "../../data/quotations";
import { formatDate } from "../../utils/formatters";

const tabs = ["All Quotations", "Draft", "Sent", "Accepted", "Rejected", "Expired", "Converted"];

export default function Quotations() {
  const rows = readQuotations();
  const { state } = useLocation();
  const navigate = useNavigate();
  const query = typeof state?.query === "string" ? state.query : "";
  const packageName = state?.packageName || "";
  const tab = tabs.includes(state?.tab) ? state.tab : tabs[0];
  const page = Number.isSafeInteger(state?.page) && state.page > 0 ? state.page : 1;
  const pageSize = [5, 10, 20].includes(state?.pageSize) ? state.pageSize : 5;

  if (!rows) {
    return <Notice tone="red">Unable to load saved quotations. Please check your browser storage and try again.</Notice>;
  }

  function updateList(changes) {
    navigate(".", { replace: true, state: { ...state, page: 1, ...changes } });
  }

  const cards = [
    {
      label: "Total Quotations",
      value: rows.length,
      tab: tabs[0],
      icon: FileText,
      tone: "bg-violet-100 text-violet-700",
    },
    {
      label: "Draft",
      value: rows.filter((row) => row.status === "Draft").length,
      tab: "Draft",
      icon: PencilLine,
      tone: "bg-slate-100 text-slate-700",
    },
    {
      label: "Sent",
      value: rows.filter((row) => row.status === "Sent").length,
      tab: "Sent",
      icon: Send,
      tone: "bg-blue-100 text-blue-700",
    },
    {
      label: "Converted",
      value: rows.filter((row) => row.status === "Converted").length,
      tab: "Converted",
      icon: CircleCheck,
      tone: "bg-emerald-100 text-emerald-700",
    },
  ];
  const packages = [...new Set(rows.map((row) => row.package).filter(Boolean))].sort();
  const search = query.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (tab !== tabs[0] && row.status !== tab) return false;
    if (packageName && row.package !== packageName) return false;
    return [row.id, row.customer, row.package, row.mobile, row.email].some(
      (field) => String(field ?? "").toLowerCase().includes(search),
    );
  });
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Vendor Portal / Sales &amp; Customers</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Quotation Management</h1>
          <p className="mt-1 text-sm text-slate-500">Create and track customer quotations saved in this browser.</p>
        </div>
        <Link
          to="/vendor/quotations/new"
          state={{ fromQuotations: true }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <Plus size={17} /> Create Quotation
        </Link>
      </header>
      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, tab: cardTab, icon: Icon, tone }) => (
          <button
            key={label}
            type="button"
            aria-pressed={tab === cardTab}
            onClick={() => updateList({ tab: cardTab, query: "", packageName: "" })}
            className={`group min-w-0 rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${tab === cardTab ? "border-violet-400 ring-1 ring-violet-200" : "border-slate-200"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600">{label}</span>
              <span className={`shrink-0 rounded-xl p-2.5 ${tone}`}><Icon size={20} /></span>
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums text-violet-800">{value}</p>
            <span className="mt-3 flex items-center gap-1 text-xs text-slate-500 group-hover:text-violet-700">
              View quotations <ArrowUpRight size={13} />
            </span>
          </button>
        ))}
      </div>
      <SalesTabs label="Quotation status" counts={Object.fromEntries(tabs.map((name, i) =>
        [name, i ? rows.filter((row) => row.status === name).length : rows.length]))} tabs={tabs} value={tab} onChange={(tab) => updateList({ tab })} />
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SalesFilters
          searchLabel="Search quotations"
          placeholder="Search ID, customer or package"
          query={query}
          onSearch={(query) => updateList({ query })}
          filterLabel="Filter by package"
          allLabel="All packages"
          options={packages}
          value={packageName}
          onFilter={(packageName) => updateList({ packageName })}
          onReset={() => updateList({ query: "", packageName: "", tab: tabs[0] })}
        />
        <div className="@container">
          <table aria-label="Quotations" className="w-full table-fixed text-left text-sm text-slate-700 @max-[48rem]:block">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 @max-[48rem]:sr-only">
              <tr>
                <th scope="col" className="w-28 px-3 py-3 @min-[56rem]:w-32">Quotation ID</th>
                <th scope="col" className="w-[17%] px-3 py-3">Customer</th>
                <th scope="col" className="px-3 py-3">Package</th>
                <th scope="col" className="w-24 px-3 py-3 @min-[56rem]:w-28">Amount</th>
                <th scope="col" className="w-26 px-3 py-3 @min-[56rem]:w-28">Valid Until</th>
                <th scope="col" className="w-28 px-3 py-3">Status</th>
                <th scope="col" className="w-22 px-3 py-3 text-center @min-[56rem]:w-24">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 @max-[48rem]:block">
              {pageRows.map((row) => <QuotationRow key={row.id} row={row} />)}
            </tbody>
          </table>
          {!filtered.length && (
            <p role="status" className="py-10 text-center text-sm text-slate-500">No quotations found.</p>
          )}
        </div>
        <SalesPagination
          count={filtered.length}
          page={currentPage}
          pageSize={pageSize}
          onPageChange={(page) => updateList({ page })}
          onPageSizeChange={(pageSize) => updateList({ pageSize })}
        />
      </div>
    </div>
  );
}

function QuotationRow({ row }) {
  return (
    <tr className="grid-cols-2 items-start gap-3 py-4 [overflow-wrap:anywhere] hover:bg-slate-50/60 @max-[48rem]:grid @min-[32rem]:grid-cols-3">
      <td className="font-medium text-slate-500 @min-[32rem]:col-span-2 @min-[48rem]:px-3">
        {row.id}
        <p className="mt-0.5 text-xs font-normal"><span className="sr-only">Created </span>{formatDate(row.created)}</p>
      </td>
      <td className="@min-[48rem]:px-3 @min-[48rem]:py-4">
        <p className="font-semibold text-slate-900">{row.customer}</p>
        <p className="mt-0.5 text-xs text-slate-500">{row.travellers} {Number(row.travellers) === 1 ? "traveller" : "travellers"}</p>
      </td>
      <td className="@min-[48rem]:px-3">
        {row.package}
        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
          <CalendarDays size={13} className="shrink-0" />
          <span className="sr-only">Travel Date</span>{formatDate(row.date)}
        </p>
      </td>
      <td className="font-semibold text-slate-900 @min-[48rem]:px-3">
        <span className="block text-xs font-normal text-slate-500 @min-[48rem]:hidden">Amount</span>
        {money(paise(row.amount))}
      </td>
      <td className="@min-[48rem]:px-3">
        <span className="block text-xs text-slate-500 @min-[48rem]:hidden">Valid Until</span>
        {formatDate(row.valid)}
      </td>
      <td className="col-start-2 row-start-1 justify-self-end @min-[32rem]:col-start-3 @min-[48rem]:px-3">
        <StatusBadge status={row.status} tone={quotationTones[row.status]} />
      </td>
      <td className="col-start-2 justify-self-end text-center @min-[32rem]:col-start-3">
        <ViewDetailsLink
          to={`/vendor/quotations/${encodeURIComponent(row.id)}`}
          id={row.id}
          state={{ fromQuotations: true }}
        />
      </td>
    </tr>
  );
}
