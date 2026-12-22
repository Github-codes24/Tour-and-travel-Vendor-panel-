import { ArrowUpRight, ChevronLeft, ChevronRight, Eye, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, Notice } from "./ui";

export function SalesSummary({ title, cards, action, description, selected, onSelect }) {
  const sixCards = cards?.length === 6;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Vendor Portal / Sales &amp; Customers</p>
          <h1 className={`text-2xl font-bold text-slate-900 ${description ? "mt-1 sm:text-3xl" : ""}`}>{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
        {action}
      </div>
      {cards && <div className="@container">
        <div className={`grid grid-cols-2 gap-3 @min-[56rem]:gap-4 ${sixCards
          ? "@min-[32rem]:grid-cols-3 @min-[50rem]:grid-cols-6"
          : "@min-[52rem]:grid-cols-5"}`}>
          {onSelect ? cards.map(({ label, value, icon: Icon, tone, disabled }) => (
            <button
              key={label}
              type="button"
              disabled={disabled}
              aria-pressed={selected === label}
              onClick={() => onSelect(label)}
              className={`group flex min-w-0 flex-col justify-between gap-2 rounded-2xl border bg-white p-3 text-left shadow-sm transition enabled:hover:-translate-y-0.5 enabled:hover:border-violet-300 enabled:hover:shadow-md focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60 @max-[52rem]:first:col-span-2 @min-[32rem]:p-4 @min-[66rem]:p-5 ${selected === label ? "border-violet-400 ring-1 ring-violet-200" : "border-slate-200"}`}
            >
              <span className="flex w-full items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-slate-600 @min-[32rem]:text-sm">{label}</span>
                <span className={`rounded-xl p-2 @min-[66rem]:p-2.5 ${tone}`}><Icon size={19} /></span>
              </span>
              <span className="text-3xl font-bold tabular-nums text-violet-800">{value}</span>
              <span aria-hidden="true" className="flex items-center gap-1 text-xs text-slate-500 group-hover:text-violet-700">
                View customers <ArrowUpRight size={13} />
              </span>
            </button>
          )) : cards.map(([label, value]) => (
            <div
              key={label}
              className={`flex flex-col justify-between gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm @min-[56rem]:gap-2 @min-[56rem]:p-5 ${sixCards
                ? ""
                : "@max-[46rem]:first:col-span-2 @max-[46rem]:first:flex-row @max-[46rem]:first:items-center"}`}
            >
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="text-2xl font-bold text-violet-700">{value}</p>
            </div>
          ))}
        </div>
      </div>}
    </>
  );
}

export function SalesTabs({ tabs, value, onChange, counts, label, disabled = [] }) {
  const layout = tabs.length > 4
    ? "grid grid-cols-3 sm:flex sm:flex-wrap"
    : tabs.length === 4 ? "grid grid-cols-2 sm:flex" : "flex";
  const countedLayout = tabs.length === 3
    ? "grid grid-cols-3 sm:flex"
    : "grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap";
  return (
    <div role="group" aria-label={label} className={`border-b border-slate-200 ${counts ? countedLayout : `overflow-x-auto whitespace-nowrap ${layout}`}`}>
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={tab === value}
          disabled={disabled.includes(tab)}
          onClick={() => onChange(tab)}
          className={`px-2 py-3 text-xs font-semibold focus-visible:outline-offset-[-3px] disabled:opacity-50 sm:px-4 sm:text-sm ${counts && tabs.length === 3 ? "max-sm:flex max-sm:flex-col max-sm:items-center max-sm:justify-between max-sm:gap-1" : ""} ${tabs.length === 7 ? "first:col-span-3 sm:max-md:px-3" : ""} ${tab === value
            ? "border-b-2 border-violet-600 text-violet-700"
            : "text-slate-500 hover:text-violet-700"}`}
        >
          {tab}
          {counts?.[tab] != null && (
            <span className={`rounded-full px-2 py-0.5 text-xs ${tabs.length === 3 ? "sm:ml-2" : "ml-2"} ${tab === value ? "bg-violet-100" : "bg-slate-100"}`}>
              {counts[tab]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function SalesFilters({
  searchLabel, placeholder, query, onSearch,
  filterLabel, allLabel, options, value, onFilter, onReset,
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <div className="relative w-full sm:min-w-64 sm:flex-1">
        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
        <input
          aria-label={searchLabel}
          value={query}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm max-[380px]:placeholder:text-xs"
        />
      </div>
      <select
        aria-label={filterLabel}
        value={value}
        onChange={(event) => onFilter(event.target.value)}
        className="min-w-0 flex-1 rounded-xl border border-slate-300 px-2 py-2.5 text-sm sm:max-w-52 sm:flex-none sm:px-3"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
      <button
        type="button"
        onClick={onReset}
        className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm hover:bg-slate-50 sm:px-4"
      >
        Reset Filters
      </button>
    </div>
  );
}

export function SalesField({ label, value, wide }) {
  return (
    <div className={`min-w-0 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
        {value === "" || value == null ? "—" : value}
      </dd>
    </div>
  );
}

export function ViewDetailsLink({ to, id, state, label = "View" }) {
  return (
    <Link
      to={to}
      state={state}
      aria-label={`${label === "View" ? "View details" : label} for ${id}`}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 font-semibold text-violet-700 hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-600"
    >
      <Eye size={17} /> {label}
    </Link>
  );
}

export function SalesError({ error, retry }) {
  return (
    <Notice tone="amber">
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
        {error}
        {retry && <Button variant="secondary" onClick={retry}>Try again</Button>}
      </div>
    </Notice>
  );
}

export function SalesPagination({ count, page, pageSize, onPageChange, onPageSizeChange }) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const from = count ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, count);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-1 pt-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
        <p>Showing {from}–{to} of {count}</p>
        <label className="flex items-center gap-2">
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
          >
            {[5, 10, 20].map((size) => <option key={size}>{size}</option>)}
          </select>
        </label>
      </div>
      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Pagination">
        <button
          type="button"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft size={17} />
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => onPageChange(number)}
            aria-current={number === page ? "page" : undefined}
            className={`min-w-9 rounded-lg border px-3 py-2 text-sm ${number === page
              ? "border-violet-600 bg-violet-600 text-white"
              : "border-slate-200 text-slate-700"}`}
          >
            {number}
          </button>
        ))}
        <button
          type="button"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight size={17} />
        </button>
      </nav>
    </div>
  );
}
