import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Phone,
  MessageCircle,
  Plus,
  ArrowLeft,
  CalendarDays,
  MessagesSquare,
  MailPlus,
  CalendarClock,
  CircleCheck,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "react-toastify";
import { StatusBadge } from "../../components/vendor/ui";
import {
  SalesError,
  SalesField,
  SalesFilters,
  SalesPagination,
  ViewDetailsLink,
} from "../../components/vendor/SalesList";
import { readEnquiries as loadRows, writeEnquiry, manualStatuses, enquiryStatuses as statuses, isClosed, recordContact } from "../../data/enquiries";
import { demoDetail } from "../../data/customerDemo";
import { formatDate } from "../../utils/formatters";
import { activeQuotation, readQuotations } from "../../data/quotations";
import { contactLinks } from "../../data/customers";
import { todayKey as localToday } from "../../utils/dateUtils";
import { LOCAL_AUTH_ENABLED } from "../../utils/localVendorAuth";
import {
  createCall, fetchCalls, fetchEnquiries, fetchEnquiry, isServerId, updateEnquiry,
} from "../../services/vendorEnquiriesService";

// With VITE_API_BASE_URL set, enquiries come from the backend.
// Without it, the existing browser-storage mode is unchanged.
const USE_API = !LOCAL_AUTH_ENABLED;

// Loads from the API and sends an expired session back to the login page.
function useRemote(load) {
  const navigate = useNavigate();
  const [result, setResult] = useState({ data: null, error: "" });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!load) return;
    const current = ++latest.current;
    try {
      const data = await load();
      if (current === latest.current) setResult({ data, error: "" });
    } catch (error) {
      if (error.status === 401) return navigate("/login", { replace: true });
      if (current === latest.current) setResult((previous) => ({ ...previous, error: error.message }));
    }
  }, [load, navigate]);
  useEffect(() => {
    const requests = latest;
    reload();
    return () => { requests.current++; };
  }, [reload]);
  return { ...result, reload };
}

function logContact(id, channel) {
  try {
    if (!demoDetail(id, "enquiries")) recordContact(id, channel);
  } catch {
    toast.error("Unable to record this contact link.");
  }
}
const pendingCalls = new Set();
async function logCall(id, onSaved) {
  if (pendingCalls.has(id)) return;
  pendingCalls.add(id);
  try {
    await createCall(id);
    await onSaved?.();
  } catch (error) {
    toast.error(error.message || "Unable to record this call.");
  } finally {
    pendingCalls.delete(id);
  }
}
const hasFollowUp = (row) => !isClosed(row) && Boolean(row.follow);
const statusTones = {
  New: "violet",
  "Follow-up": "amber",
  Contacted: "blue",
  Converted: "green",
};

export default function EnquiriesCallbacks() {
  const remote = useRemote(USE_API ? fetchEnquiries : null);
  const rows = USE_API ? remote.data : loadRows();
  const saving = useRef(false);
  const navigate = useNavigate();
  const { state } = useLocation();
  const activeCard = state?.activeCard ?? "all";
  const query = typeof state?.query === "string" ? state.query : "";
  const status = statuses.includes(state?.status) ? state.status : "";
  const tab = ["Follow-ups", "Converted"].includes(state?.tab) ? state.tab : "All Enquiries";
  const currentPage = Number.isSafeInteger(state?.page) && state.page > 0 ? state.page : 1;
  const pageSize = [5, 10, 20].includes(state?.pageSize) ? state.pageSize : 5;
  const updateList = (changes) => navigate(".", { replace: true, state: { ...state, page: 1, ...changes } });
  const followUpInputs = useRef({});
  const today = localToday();
  if (USE_API && !rows) return remote.error
    ? <SalesError error={remote.error} retry={remote.reload} />
    : <p role="status" className="rounded-xl bg-white p-5 text-slate-500">Loading enquiries…</p>;
  if (!rows) return <p role="alert" className="rounded-xl bg-white p-5 text-red-700">Unable to read saved enquiries.</p>;

  const openFollowUpPicker = (id) => {
    const input = followUpInputs.current[id];
    if (!input) return;
    try {
      if (typeof input.showPicker === "function") input.showPicker();
      else input.click();
    } catch {
      input.click();
    }
  };

  const persistRow = async (id, patch) => {
    if (USE_API) {
      if (saving.current) return;
      saving.current = true;
      try {
        await updateEnquiry(id, patch);
        toast.success("Enquiry updated");
        await remote.reload();
      } catch (error) {
        if (error.status === 401) return navigate("/login", { replace: true });
        toast.error(error.message || "Unable to update enquiry");
      } finally {
        saving.current = false;
      }
      return;
    }
    try {
      const current = rows.find((item) => item.id === id);
      writeEnquiry({ id, updatedAt: current?.updatedAt ?? "", ...patch });
      toast.success("Enquiry updated");
    } catch (error) {
      toast.error(error.message || "Unable to update enquiry");
    }
  };
  const updateStatus = (row, nextStatus) => {
    if (row.status === "Converted" || !manualStatuses.includes(nextStatus))
      return;
    if (nextStatus === "Follow-up" && (!row.follow || row.follow < today)) {
      toast.info("Choose a follow-up date to update the status.");
      openFollowUpPicker(row.id);
      return;
    }
    persistRow(row.id, { status: nextStatus });
  };
  const updateFollowUp = (row, nextDate) => {
    if (isClosed(row)) return;
    persistRow(row.id, { follow: nextDate, ...(nextDate && { status: "Follow-up" }) });
  };

  const displayFollowUp = (value) => {
    if (!value) return "Select Date";
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  };
  const search = query.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const matches = [row.id, row.customer, row.mobile, row.email, row.package]
      .some((field) => field.toLowerCase().includes(search));
    return matches &&
      (activeCard !== "new" || row.status === "New") &&
      (activeCard !== "today" || (hasFollowUp(row) && row.follow === today)) &&
      (!status || row.status === status) &&
      (tab === "All Enquiries" || (tab === "Follow-ups" && hasFollowUp(row)) ||
        (tab === "Converted" && row.status === "Converted"));
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const displayedPage = Math.min(currentPage, totalPages);
  const pageRows = filtered.slice(
    (displayedPage - 1) * pageSize,
    displayedPage * pageSize,
  );

  const cards = [
    {
      id: "all",
      label: "Total Enquiries",
      value: rows.length,
      icon: MessagesSquare,
      tone: "bg-violet-100 text-violet-700",
    },
    {
      id: "new",
      label: "New Enquiries",
      value: rows.filter((r) => r.status === "New").length,
      icon: MailPlus,
      tone: "bg-blue-100 text-blue-700",
    },
    {
      id: "today",
      label: "Today's Follow-ups",
      value: rows.filter((r) => hasFollowUp(r) && r.follow === today).length,
      icon: CalendarClock,
      tone: "bg-amber-100 text-amber-700",
    },
    {
      id: "converted",
      label: "Converted",
      value: rows.filter((r) => r.status === "Converted").length,
      icon: CircleCheck,
      tone: "bg-emerald-100 text-emerald-700",
    },
  ];
  const tabs = [
    { label: "All Enquiries", count: rows.length },
    { label: "Follow-ups", count: rows.filter(hasFollowUp).length },
    {
      label: "Converted",
      count: rows.filter((r) => r.status === "Converted").length,
    },
  ];
  const handleCardClick = (id) => updateList({
    activeCard: id, tab: id === "converted" ? "Converted" : id === "today" ? "Follow-ups" : "All Enquiries",
    query: "", status: "",
  });
  const handleTabClick = (tab) => updateList({
    tab, activeCard: tab === "Converted" ? "converted" : tab === "All Enquiries" ? "all" : "", status: "",
  });
  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-slate-500">
          Vendor Portal / Sales &amp; Customers
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Enquiries &amp; Callbacks
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {USE_API ? "Track customer enquiries and follow-ups." : "Track customer enquiries and follow-ups saved in this browser."}
        </p>
      </header>
      {USE_API && remote.error && <SalesError error={remote.error} retry={remote.reload} />}
      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ id, label, value, icon: Icon, tone }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeCard === id}
            onClick={() => handleCardClick(id)}
            className={`group min-w-0 rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${activeCard === id ? "border-violet-400 ring-1 ring-violet-200" : "border-slate-200"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600">
                {label}
              </span>
              <span className={`shrink-0 rounded-xl p-2.5 ${tone}`}>
                <Icon size={20} />
              </span>
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums text-violet-800">
              {value}
            </p>
            <span className="mt-3 flex items-center gap-1 text-xs text-slate-500 group-hover:text-violet-700">
              View enquiries <ArrowUpRight size={13} />
            </span>
          </button>
        ))}
      </div>
      <div
        className="flex gap-2 overflow-x-auto border-b border-slate-200"
        aria-label="Enquiry categories"
      >
        {tabs.map(({ label, count }) => (
          <button
            key={label}
            type="button"
            aria-pressed={tab === label}
            onClick={() => handleTabClick(label)}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${tab === label ? "border-violet-700 text-violet-700" : "border-transparent text-slate-500 hover:text-violet-700"}`}
          >
            {label}
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${tab === label ? "bg-violet-100" : "bg-slate-100"}`}
            >
              {count}
            </span>
          </button>
        ))}
      </div>
      {(activeCard === "new" || activeCard === "today") && (
        <div className="flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800">
          <span>
            {activeCard === "new"
              ? "Showing new enquiries"
              : "Showing today's follow-ups"}
          </span>
          <button
            type="button"
            onClick={() => handleCardClick("all")}
            className="font-semibold hover:underline"
          >
            Clear
          </button>
        </div>
      )}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SalesFilters
          searchLabel="Search enquiries"
          placeholder="Search enquiry, customer, mobile or email"
          query={query}
          onSearch={(query) => updateList({ query })}
          filterLabel="Filter by status"
          allLabel="All statuses"
          options={
            activeCard === "new"
              ? ["New"]
              : tab === "Converted"
                ? ["Converted"]
                : tab === "Follow-ups"
                  ? manualStatuses.filter((s) => s !== "Not Interested")
                  : statuses
          }
          value={status}
          onFilter={(status) => updateList({ status })}
          onReset={() => handleCardClick("all")}
        />
        <div className="@container">
          <table
            aria-label="Enquiries"
            className="w-full table-fixed text-left text-sm text-slate-700 @max-[46rem]:block"
          >
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 @max-[46rem]:sr-only">
              <tr>
                <th scope="col" className="w-[15%] px-3 py-3">
                  Enquiry ID
                </th>
                <th scope="col" className="px-3 py-3">
                  Customer
                </th>
                <th scope="col" className="px-3 py-3">
                  Package
                </th>
                <th scope="col" className="w-36 px-3 py-3">
                  Next Follow-up
                </th>
                <th scope="col" className="w-36 px-3 py-3">
                  Status
                </th>
                <th scope="col" className="w-24 px-3 py-3 text-center">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 @max-[46rem]:block">
              {pageRows.map((row) => (
                <tr
                  key={row.id}
                  className="items-center gap-x-2 gap-y-2 py-4 hover:bg-slate-50/60 @max-[46rem]:grid @max-[46rem]:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <td className="text-xs font-medium text-slate-500 [overflow-wrap:anywhere] @min-[46rem]:px-3 @min-[46rem]:text-sm">
                    {row.id}
                  </td>
                  <td className="col-span-2 [overflow-wrap:anywhere] @min-[46rem]:px-3 @min-[46rem]:py-4">
                    <p className="font-semibold text-slate-900">
                      {row.customer}
                    </p>
                    {contactLinks(row).call && (
                      <a
                        href={contactLinks(row).call}
                        onClick={() => (USE_API ? logCall(row.id) : logContact(row.id, "Call"))}
                        className="mt-0.5 inline-block text-xs text-slate-500 hover:text-violet-700 hover:underline"
                      >
                        {row.mobile}
                      </a>
                    )}
                  </td>
                  <td className="col-span-2 [overflow-wrap:anywhere] @min-[46rem]:px-3">
                    {row.package || "—"}
                  </td>
                  <td className="@min-[46rem]:px-3">
                    <span className="block text-xs text-slate-500 @min-[46rem]:hidden">
                      Next Follow-up
                    </span>
                    {row.status === "Converted" ||
                    row.status === "Not Interested" ? (
                      <span className="text-xs text-slate-400">
                        {row.follow ? displayFollowUp(row.follow) : "—"}
                      </span>
                    ) : (
                      <div className="relative inline-flex">
                        <button
                          type="button"
                          onClick={() => openFollowUpPicker(row.id)}
                          className="mt-1 inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:opacity-60 @min-[46rem]:mt-0"
                        >
                          <span className="truncate">
                            {displayFollowUp(row.follow)}
                          </span>
                          <CalendarDays
                            size={14}
                            className="shrink-0 text-slate-400"
                          />
                        </button>
                        <input
                          ref={(element) => {
                            followUpInputs.current[row.id] = element;
                          }}
                          type="date"
                          min={today}
                          value={row.follow || ""}
                          onChange={(event) =>
                            updateFollowUp(row, event.target.value)
                          }
                          aria-label={`Next follow-up date for ${row.id}`}
                          className="pointer-events-none absolute h-px w-px opacity-0"
                        />
                      </div>
                    )}
                  </td>
                  <td className="col-start-2 row-start-1 justify-self-end @min-[46rem]:px-3">
                    {row.status === "Converted" ? (
                      <StatusBadge
                        status={row.status}
                        tone={statusTones[row.status]}
                      />
                    ) : (
                      <select
                        value={row.status}
                        onChange={(event) =>
                          updateStatus(row, event.target.value)
                        }
                        aria-label={`Status for ${row.id}`}
                        className={`h-8 max-w-36 rounded-lg border px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-violet-500/20 ${
                          row.status === "New"
                            ? "border-violet-200 bg-violet-50 text-violet-700"
                            : row.status === "Follow-up"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : row.status === "Contacted"
                                ? "border-sky-200 bg-sky-50 text-sky-700"
                                : row.status === "Not Interested"
                                  ? "border-rose-200 bg-rose-50 text-rose-700"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {manualStatuses.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="justify-self-end text-center">
                    <ViewDetailsLink
                      to={`/vendor/enquiries/${encodeURIComponent(row.id)}`}
                      id={row.id}
                      state={{ fromEnquiries: true }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="py-10 text-center text-sm text-slate-500">
              No enquiries found.
            </p>
          )}
        </div>
        <SalesPagination
          count={filtered.length}
          page={displayedPage}
          pageSize={pageSize}
          onPageChange={(page) => updateList({ page })}
          onPageSizeChange={(pageSize) => updateList({ pageSize })}
        />
      </div>
    </div>
  );
}

export function EnquiryDetails() {
  const { id } = useParams();
  // Demo and browser-saved records keep using the local path.
  return USE_API && isServerId(id) ? <ServerEnquiryDetails key={id} id={id} /> : <LocalEnquiryDetails id={id} />;
}

function ServerEnquiryDetails({ id }) {
  const load = useCallback(async () => {
    const [enquiry, calls] = await Promise.allSettled([fetchEnquiry(id), fetchCalls(id)]);
    if (enquiry.status === "rejected") {
      if (enquiry.reason.status === 404) return { missing: true };
      throw enquiry.reason;
    }
    const records = calls.value || [];
    return {
      calls: records,
      callsError: calls.reason?.message || "",
      // The newest callback note is shown as the current remarks.
      source: { ...enquiry.value, remarks: records.find((call) => call.notes)?.notes || "" },
    };
  }, [id]);
  const { data, error, reload } = useRemote(load);

  if (!data) return error
    ? <SalesError error={error} retry={reload} />
    : <p role="status" className="rounded-xl bg-white p-5 text-slate-500">Loading enquiry…</p>;
  return <EnquiryEditor source={data.source} remote={{ calls: data.calls, callsError: data.callsError || error, reload }} />;
}

function LocalEnquiryDetails({ id }) {
  const rows = loadRows();
  const source = demoDetail(id, "enquiries") ?? rows?.find((item) => item.id === id);
  return <EnquiryEditor key={id + "/" + source?.updatedAt} source={source} loadError={!rows} />;
}

function EnquiryEditor({ source, loadError, remote }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => (source ? { ...source } : null));
  const [saving, setSaving] = useState(false);

  if (!source || !draft || draft.id !== source.id) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <button
          type="button"
          onClick={() =>
            state?.fromCustomer || state?.fromEnquiries ? navigate(-1) : navigate("/vendor/enquiries")
          }
          className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <h1 className="mt-5 text-xl font-bold text-slate-900">
          {loadError ? "Unable to load saved enquiries" : "Enquiry not found"}
        </h1>
      </div>
    );
  }
  const update = (field, value) =>
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "status" && value === "Not Interested"
        ? { follow: "" }
        : {}),
    }));
  const saveRemote = async () => {
    const remarks = (draft.remarks || "").trim();
    const remarksChanged = remarks !== (source.remarks || "");
    if (remarksChanged && !remarks) return toast.error("Saved remarks can't be removed. Enter a new note or Reset.");
    const changes = {};
    if (draft.status !== source.status) changes.status = draft.status;
    if ((draft.follow || "") !== (source.follow || "")) changes.follow = draft.follow || "";
    setSaving(true);
    let saved = {};
    try {
      if (Object.keys(changes).length) {
        saved = await updateEnquiry(draft.id, changes);
      }
      if (remarksChanged) await createCall(draft.id, { notes: remarks, follow: draft.follow });
      setDraft((current) => ({ ...current, ...saved, remarks }));
      toast.success("Enquiry updated");
    } catch (error) {
      if (error.status === 401) return navigate("/login", { replace: true });
      toast.error(saved.id ? `Status saved, but remarks were not: ${error.message}` : error.message);
    } finally {
      await remote.reload();
      setSaving(false);
    }
  };
  const save = () => {
    if (remote) return saveRemote();
    try {
      const updated = writeEnquiry({
        id: draft.id, updatedAt: draft.updatedAt ?? "",
        status: draft.status,
        follow: draft.follow || "",
        remarks: draft.remarks || "",
      });
      setDraft(updated.find((row) => row.id === draft.id));
      toast.success("Enquiry updated");
    } catch (error) {
      toast.error(error.message || "Unable to save enquiry");
    }
  };
  const quotes = readQuotations();
  const existing = quotes && (activeQuotation(source.id, quotes) || quotes.find((item) => item.enquiryId === source.id && item.status === "Converted"));
  const createQuotation = () => {
    if (existing) return navigate(`/vendor/quotations/${encodeURIComponent(existing.id)}`, { state: { fromEnquiry: true } });
    const latest = loadRows()?.find((row) => row.id === draft.id);
    if (!latest || isClosed(latest) || isClosed(draft))
      return toast.error("This enquiry is closed.");
    if (
      ["status", "follow", "remarks"].some(
        (key) => (latest[key] || "") !== (draft[key] || ""),
      )
    )
      return toast.error("Save follow-up changes first.");
    navigate("/vendor/quotations/new", { state: { enquiryId: latest.id, fromEnquiry: true } });
  };
  const history = remote ? remote.calls.map((call) => ({
    type: "Callback record",
    at: call.createdAt,
    detail: [
      `Call status: ${call.callStatus}`,
      call.followUpDate && `Follow-up: ${formatDate(call.followUpDate.slice(0, 10))}`,
      call.notes,
    ].filter(Boolean).join("\n"),
  })) : [
    ...(source.communicationHistory || []),
    ...(draft.statusHistory || []).map((item) => ({ ...item, type: "Status" })),
    ...(draft.followUpHistory || []).map((item) => ({
      ...item,
      type: "Follow-up date",
    })),
    ...(draft.remarksHistory || []).map((item) => ({
      ...item,
      type: "Remarks",
    })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const converted = draft.status === "Converted";
  const dirty = ["status", "follow", "remarks"].some(
    (key) => (source?.[key] || "") !== (draft[key] || ""),
  );
  const invalidDate = Boolean(
    draft.follow &&
    draft.follow < localToday(),
  );
  const missingDate = draft.status === "Follow-up" && !draft.follow;
  const goBack = () => {
    if (dirty && !window.confirm("Discard unsaved follow-up changes?")) return;
    if (state?.fromCustomer || state?.fromEnquiries) navigate(-1);
    else navigate("/vendor/enquiries");
  };
  const inputClass =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-slate-50 disabled:text-slate-500";
  const panel =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
  const heading = (Icon, title, subtitle) => (
    <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
      <span className="rounded-xl bg-violet-50 p-2.5 text-violet-700">
        <Icon size={19} />
      </span>
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );

  const { call, whatsapp } = contactLinks(draft);

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50"
      >
        <ArrowLeft size={17} />{" "}
        {state?.fromCustomer ? "Back to Customer" : "Back to Enquiries"}
      </button>
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs text-slate-500">
          Vendor Portal / Sales &amp; Customers / Enquiry Details
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
              <MessagesSquare size={24} />
            </div>
            <div className="min-w-0 break-words">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Enquiry {draft.id}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {draft.customer} · {draft.package}
              </p>
            </div>
          </div>
          <StatusBadge
            status={source?.status || draft.status}
            tone={statusTones[source?.status || draft.status]}
          />
        </div>
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <SalesField label="Enquiry Date" value={formatDate(draft.created)} />
          <SalesField
            label="Next Follow-up"
            value={source?.follow ? formatDate(source.follow) : "Not scheduled"}
          />
          <SalesField
            label="Preferred Travel Date"
            value={formatDate(draft.date)}
          />
        </div>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <section className={panel}>
            {heading(
              Phone,
              "Customer Information",
              "Contact details submitted by the customer",
            )}
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              <SalesField label="Full Name" value={draft.customer} />
              <SalesField label="Mobile Number" value={draft.mobile} />
              <SalesField label="Email Address" value={draft.email} wide />
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              {call && (
                <a
                  href={call}
                  onClick={() => (remote ? logCall(draft.id, remote.reload) : logContact(draft.id, "Call"))}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Phone size={15} />
                  Call Customer
                </a>
              )}
              {whatsapp && (
                <a
                  href={whatsapp}
                  onClick={() => { if (!remote) logContact(draft.id, "WhatsApp"); }}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  <MessageCircle size={15} />
                  WhatsApp
                </a>
              )}
            </div>
          </section>
          <section className={panel}>
            {heading(
              CalendarDays,
              "Package Information",
              "Customer travel requirements",
            )}
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              <SalesField label="Package Name" value={draft.package} />
              <SalesField label="Departure City" value={draft.city} />
              <SalesField
                label="Number of Travellers"
                value={draft.travellers}
              />
            </dl>
            <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Customer Message
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                {draft.message || "No message provided."}
              </p>
            </div>
          </section>
          <section className={panel}>
            {heading(
              CalendarClock,
              "Follow-up History",
              remote ? "Saved callback records and notes" : "Saved status, schedule and remarks changes",
            )}
            {remote?.callsError && <div className="mt-4"><SalesError error={remote.callsError} retry={remote.reload} /></div>}
            {!history.length ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No follow-up activity yet.
              </div>
            ) : (
              <ol className="mt-5 space-y-5">
                {history.map((item, index) => (
                  <li
                    key={`${item.at}-${index}`}
                    className="relative ml-2 border-l border-violet-200 pl-5"
                  >
                    <span className="absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full bg-violet-500 ring-4 ring-white" />
                    <p className="text-sm font-semibold text-slate-800">
                      {item.type} {item.detail ? "" : item.to === "Link opened" ? "link opened" : "updated"}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">
                      {item.detail ?? (item.to !== "Link opened" && `${item.from || "—"} → ${item.to || "—"}`)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {Number.isFinite(Date.parse(item.at)) ? new Date(item.at).toLocaleString() : "—"}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
        <div className="min-w-0 space-y-5">
          <section className={panel}>
            {heading(
              CalendarClock,
              "Manage Follow-up",
              "Update status, schedule and remarks",
            )}
            {converted && (
              <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                Converted enquiry — follow-up is read-only.
              </p>
            )}
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (dirty && !converted && !missingDate && !invalidDate) save();
              }}
            >
              <label className="block text-sm font-medium text-slate-700">
                Enquiry Status
                <select
                  className={inputClass}
                  disabled={converted}
                  value={draft.status}
                  onChange={(e) => update("status", e.target.value)}
                >
                  {(converted ? ["Converted"] : manualStatuses).map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Next Follow-up Date{" "}
                {draft.status === "Follow-up" && (
                  <span className="text-rose-600">*</span>
                )}
                <input
                  className={inputClass}
                  type="date"
                  min={localToday()}
                  required={draft.status === "Follow-up"}
                  disabled={isClosed(draft)}
                  value={draft.follow || ""}
                  onChange={(e) => update("follow", e.target.value)}
                />
              </label>
              {(missingDate || invalidDate) && (
                <p className="text-xs text-rose-600">
                  {missingDate
                    ? "Select a follow-up date."
                    : "Select today or a future date."}
                </p>
              )}
              {draft.status === "Not Interested" && (
                <p className="text-xs text-slate-500">
                  The pending follow-up date will be cleared on save.
                </p>
              )}
              <label className="block text-sm font-medium text-slate-700">
                Remarks
                <textarea
                  className={`${inputClass} resize-y`}
                  disabled={converted}
                  rows={4}
                  maxLength={2000}
                  placeholder="Add customer response or follow-up notes..."
                  value={draft.remarks || ""}
                  onChange={(e) => update("remarks", e.target.value)}
                />
              </label>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{dirty ? "Unsaved changes" : "All changes saved"}</span>
                {dirty && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...source })}
                    className="font-semibold text-violet-700 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={saving || converted || !dirty || missingDate || invalidDate}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CircleCheck size={17} />
                Save Follow-up
              </button>
            </form>
          </section>
          <section className={panel}>
            {heading(Plus, "Quotation", "Prepare a quotation for this enquiry")}
            <button
              type="button"
              onClick={createQuotation}
              disabled={Boolean(remote) || !quotes || (!existing && (isClosed(draft) || isClosed(source))) || dirty}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-violet-300 px-4 py-3 text-sm font-semibold text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} />
              {existing ? "View Quotation" : "Create Quotation"}
            </button>
            <p className="mt-3 text-xs text-slate-500">
              {remote ? "Quotations can't be linked to server enquiries yet." : !quotes ? "Saved quotations are unavailable." : existing ? existing.id : isClosed(draft) || isClosed(source)
                ? "Quotation unavailable for closed enquiries."
                : dirty
                  ? "Save your follow-up changes first."
                  : "Customer and package details will be prefilled."}
            </p>
          </section>
        </div>
      </div>
      <div className="flex justify-end border-t border-slate-200 pt-5">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-violet-300 hover:bg-slate-50 hover:text-violet-700"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
