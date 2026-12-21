import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Search, Eye, Phone, MessageCircle, Plus, ArrowLeft, ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { toast } from "react-toastify";
import { StatusBadge } from "../../components/vendor/ui";
import { formatDate } from "../../utils/formatters";

const enquiryDemo = [
  { id:"ENQ-1001", customer:"Amit Sharma", mobile:"9876543210", email:"amit@example.com", package:"Kashmir Paradise", date:"2026-02-15", travellers:4, created:"2026-12-20", follow:"2026-12-22", status:"New", city:"Pune", message:"Interested in a family package." },
  { id:"ENQ-1002", customer:"Neha Patel", mobile:"9822001122", email:"neha@example.com", package:"Goa Beach Escape", date:"2026-03-10", travellers:2, created:"2026-12-19", follow:"2026-12-21", status:"Follow-up", city:"Mumbai", message:"Need options near Baga." },
  { id:"ENQ-1003", customer:"Rahul Verma", mobile:"9811122233", email:"rahul@example.com", package:"Manali Adventure", date:"2026-04-05", travellers:6, created:"2026-12-18", follow:"", status:"Converted", city:"Delhi", message:"Group trip for friends." },
];

const statuses=["New","Contacted","Interested","Follow-up","No Response","Not Interested","Converted"];
const statusTones = { New: "violet", "Follow-up": "amber", Interested: "blue", Converted: "green" };
const PAGE_SIZE_OPTIONS=[5,10,20];

function readEnquiries() {
  try {
    const saved=JSON.parse(localStorage.getItem("vendor_enquiries")||"null");
    return Array.isArray(saved) ? saved : enquiryDemo;
  } catch {
    return enquiryDemo;
  }
}

export default function EnquiriesCallbacks(){
  const [rows,setRows]=useState(readEnquiries);
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const [tab,setTab]=useState("All");
  const [currentPage,setCurrentPage]=useState(1);
  const [pageSize,setPageSize]=useState(5);
  const [savingIds,setSavingIds]=useState({});
  const followUpInputs=useRef({});
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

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

  const persistRow = async (id, patch, options = {}) => {
    const previous = rows.find((row) => row.id === id);
    if (!previous) return;
    setSavingIds((current) => ({ ...current, [id]: true }));
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row));
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
      const next = rows.map((row) => row.id === id ? { ...row, ...patch } : row);
      localStorage.setItem("vendor_enquiries", JSON.stringify(next));
      toast.success(options.successMessage || "Enquiry updated");
    } catch {
      setRows((current) => current.map((row) => row.id === id ? previous : row));
      toast.error("Unable to update enquiry. Previous values restored.");
    } finally {
      setSavingIds((current) => ({ ...current, [id]: false }));
    }
  };

  const updateStatus = (row, nextStatus) => {
    if (row.status === "Converted" || savingIds[row.id]) return;
    if (nextStatus === "Converted") return;
    if (nextStatus === "Follow-up" && !row.follow) {
      toast.error("Select a Next Follow-up Date before changing status to Follow-up.");
      return;
    }
    const nextFollow = ["Not Interested", "Converted"].includes(nextStatus) ? "" : row.follow;
    const statusHistory = [...(row.statusHistory || []), { from: row.status, to: nextStatus, at: new Date().toISOString() }];
    persistRow(row.id, { status: nextStatus, follow: nextFollow, statusHistory }, {
      successMessage: ["Not Interested", "Converted"].includes(nextStatus) ? "Status updated and follow-up cleared" : "Enquiry status updated",
    });
  };

  const updateFollowUp = (row, nextDate) => {
    if (row.status === "Converted" || row.status === "Not Interested" || savingIds[row.id]) return;
    if (row.status === "Follow-up" && !nextDate) {
      toast.error("Follow-up Date is required while status is Follow-up.");
      return;
    }
    if (nextDate && nextDate < today) {
      toast.error("Past follow-up dates cannot be selected.");
      return;
    }
    const followUpHistory = [...(row.followUpHistory || []), { from: row.follow || "", to: nextDate, at: new Date().toISOString() }];
    persistRow(row.id, { follow: nextDate, followUpHistory }, { successMessage: "Follow-up date updated" });
  };

  const displayFollowUp = (value) => {
    if (!value) return "Select Date";
    const [year,month,day] = value.split("-");
    return `${day}/${month}/${year}`;
  };
  const filtered=useMemo(()=>rows.filter(r=>{
    const hay=`${r.id} ${r.customer} ${r.mobile} ${r.email} ${r.package}`.toLowerCase();
    return hay.includes(query.toLowerCase()) && (!status||r.status===status) &&
      (tab==="All"||(tab==="Follow-ups"&&r.status==="Follow-up")||(tab==="Converted"&&r.status==="Converted"));
  }),[rows,query,status,tab]);
  const totalPages=Math.max(1,Math.ceil(filtered.length/pageSize));
  const displayedPage=Math.min(currentPage,totalPages);
  const pageRows=filtered.slice((displayedPage-1)*pageSize,displayedPage*pageSize);
  const showingFrom=filtered.length ? (displayedPage-1)*pageSize+1 : 0;
  const showingTo=Math.min(displayedPage*pageSize,filtered.length);
  const cards=[["Total Enquiries",rows.length],["New Enquiries",rows.filter(r=>r.status==="New").length],["Today's Follow-ups",rows.filter(r=>r.follow===new Date().toISOString().slice(0,10)).length],["Converted",rows.filter(r=>r.status==="Converted").length],["Not Interested",rows.filter(r=>r.status==="Not Interested").length]];

  return <div className="space-y-6">
    <div><p className="text-sm text-slate-500">Vendor Portal / Sales &amp; Customers</p><h1 className="text-2xl font-bold text-slate-900">Enquiries &amp; Callbacks</h1></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([label,value])=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-violet-700">{value}</p></div>)}</div>
    <div className="flex overflow-x-auto whitespace-nowrap border-b border-slate-200">{["All","Follow-ups","Converted"].map(x=><button key={x} onClick={()=>{setTab(x);setCurrentPage(1);}} className={`px-2 py-3 text-xs sm:px-4 sm:text-sm font-semibold ${tab===x?"border-b-2 border-violet-600 text-violet-700":"text-slate-500"}`}>{x==="All"?"All Enquiries":x}</button>)}</div>
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-full sm:min-w-64 sm:flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input aria-label="Search enquiries" value={query} onChange={e=>{setQuery(e.target.value);setCurrentPage(1);}} placeholder="Search enquiry, customer, mobile or email" className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm"/></div>
        <select aria-label="Filter by status" value={status} onChange={e=>{setStatus(e.target.value);setCurrentPage(1);}} className="min-w-0 flex-1 rounded-xl border border-slate-300 px-2 py-2.5 text-sm sm:flex-none sm:px-3"><option value="">All statuses</option>{statuses.map(x=><option key={x}>{x}</option>)}</select>
        <button onClick={()=>{setQuery("");setStatus("");setCurrentPage(1);}} className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm sm:px-4">Reset Filters</button>
      </div>
      <div className="@container">
        <table aria-label="Enquiries" className="w-full table-fixed text-left text-sm text-slate-700 @max-[46rem]:block">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 @max-[46rem]:sr-only">
            <tr>
              <th scope="col" className="w-[15%] px-3 py-3">Enquiry ID</th>
              <th scope="col" className="px-3 py-3">Customer</th>
              <th scope="col" className="px-3 py-3">Package</th>
              <th scope="col" className="w-36 px-3 py-3">Next Follow-up</th>
              <th scope="col" className="w-36 px-3 py-3">Status</th>
              <th scope="col" className="w-24 px-3 py-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 @max-[46rem]:block">
            {pageRows.map((row) => (
              <tr key={row.id} className="items-center gap-x-2 gap-y-2 py-4 hover:bg-slate-50/60 @max-[46rem]:grid @max-[46rem]:grid-cols-[minmax(0,1fr)_auto]">
                <td className="text-xs font-medium text-slate-500 [overflow-wrap:anywhere] @min-[46rem]:px-3 @min-[46rem]:text-sm">
                  {row.id}
                </td>
                <td className="col-span-2 [overflow-wrap:anywhere] @min-[46rem]:px-3 @min-[46rem]:py-4">
                  <p className="font-semibold text-slate-900">{row.customer}</p>
                  {row.mobile && (
                    <a href={`tel:${row.mobile}`} className="mt-0.5 inline-block text-xs text-slate-500 hover:text-violet-700 hover:underline">
                      {row.mobile}
                    </a>
                  )}
                </td>
                <td className="col-span-2 [overflow-wrap:anywhere] @min-[46rem]:px-3">
                  {row.package || "—"}
                </td>
                <td className="@min-[46rem]:px-3">
                  <span className="block text-xs text-slate-500 @min-[46rem]:hidden">Next Follow-up</span>
                  {row.status === "Converted" || row.status === "Not Interested" ? (
                    <span className="text-xs text-slate-400">{row.follow ? displayFollowUp(row.follow) : "—"}</span>
                  ) : (
                    <div className="relative inline-flex">
                      <button
                        type="button"
                        onClick={() => openFollowUpPicker(row.id)}
                        disabled={Boolean(savingIds[row.id])}
                        className="mt-1 inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 hover:border-violet-300 hover:bg-violet-50/40 disabled:opacity-60 @min-[46rem]:mt-0"
                      >
                        <span className="truncate">{displayFollowUp(row.follow)}</span>
                        <CalendarDays size={14} className="shrink-0 text-slate-400" />
                      </button>
                      <input
                        ref={(element) => { followUpInputs.current[row.id] = element; }}
                        type="date"
                        min={today}
                        value={row.follow || ""}
                        disabled={Boolean(savingIds[row.id])}
                        onChange={(event) => updateFollowUp(row, event.target.value)}
                        aria-label={`Next follow-up date for ${row.id}`}
                        className="pointer-events-none absolute h-px w-px opacity-0"
                      />
                    </div>
                  )}
                </td>
                <td className="col-start-2 row-start-1 justify-self-end @min-[46rem]:px-3">
                  {row.status === "Converted" ? (
                    <StatusBadge status={row.status} tone={statusTones[row.status]} />
                  ) : (
                    <select
                      value={row.status}
                      disabled={Boolean(savingIds[row.id])}
                      onChange={(event) => updateStatus(row, event.target.value)}
                      aria-label={`Status for ${row.id}`}
                      className={`h-8 max-w-36 rounded-lg border px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-violet-500/20 ${
                        row.status === "New" ? "border-violet-200 bg-violet-50 text-violet-700" :
                        row.status === "Follow-up" ? "border-amber-200 bg-amber-50 text-amber-700" :
                        row.status === "Interested" ? "border-sky-200 bg-sky-50 text-sky-700" :
                        row.status === "Not Interested" ? "border-rose-200 bg-rose-50 text-rose-700" :
                        "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      {statuses.filter((item) => item !== "Converted").map((item) => <option key={item}>{item}</option>)}
                    </select>
                  )}
                </td>
                <td className="justify-self-end text-center">
                  <Link
                    to={`/vendor/enquiries/${encodeURIComponent(row.id)}`}
                    aria-label={`View details for ${row.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold text-violet-700 hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-600"
                  >
                    <Eye size={17} /> View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="py-10 text-center text-sm text-slate-500">No enquiries found.</p>}
      </div>
      <div className="flex flex-col gap-3 border-t border-slate-200 px-1 pt-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-4"><p className="text-sm text-slate-500">Showing {showingFrom}–{showingTo} of {filtered.length}</p><label className="flex items-center gap-2 text-sm text-slate-500">Rows per page<select value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setCurrentPage(1);}} className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm">{PAGE_SIZE_OPTIONS.map(size=><option key={size} value={size}>{size}</option>)}</select></label></div>
        <nav className="flex items-center gap-1.5" aria-label="Pagination"><button type="button" disabled={displayedPage===1} onClick={()=>setCurrentPage(displayedPage-1)} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={17}/></button>{Array.from({length:totalPages},(_,i)=>i+1).map(page=><button key={page} type="button" onClick={()=>setCurrentPage(page)} aria-current={page===displayedPage?"page":undefined} className={`min-w-9 rounded-lg border px-3 py-2 text-sm ${page===displayedPage?"border-violet-600 bg-violet-600 text-white":"border-slate-200 text-slate-700"}`}>{page}</button>)}<button type="button" disabled={displayedPage===totalPages} onClick={()=>setCurrentPage(displayedPage+1)} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40" aria-label="Next page"><ChevronRight size={17}/></button></nav>
      </div>
    </div>
  </div>;
}

function EnquiryField({ label, value, wide }) {
  return (
    <div className={`min-w-0 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
        {value === "" || value == null ? "—" : value}
      </dd>
    </div>
  );
}

export function EnquiryDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const rows = readEnquiries();
  const source = rows.find((item) => String(item.id) === id);
  const [draft, setDraft] = useState(() => source ? {...source} : null);

  if (!draft) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700"><ArrowLeft size={16}/>Back</button><h1 className="mt-5 text-xl font-bold text-slate-900">Enquiry not found</h1></div>;
  }
  const update=(field,value)=>setDraft(current=>({...current,[field]:value}));
  const save=()=>{localStorage.setItem("vendor_enquiries",JSON.stringify(rows.map(item=>item.id===draft.id?draft:item)));toast.success("Enquiry updated");};
  const createQuotation=()=>{localStorage.setItem("vendor_selected_enquiry",JSON.stringify(draft));navigate("/vendor/quotations");};

  return <div className="space-y-6">
    <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700"><ArrowLeft size={16}/>Back to Enquiries</button>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-slate-950 px-5 py-6 sm:px-7">
        <p className="text-xs text-slate-300">Vendor Portal / Sales &amp; Customers / Enquiries &amp; Callbacks</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h1 className="text-2xl font-bold text-white">Enquiry {draft.id}</h1>
            <p className="mt-1 text-sm text-slate-300">{draft.customer} • {draft.package}</p>
          </div>
          <StatusBadge status={draft.status} tone={statusTones[draft.status]} />
        </div>
      </div>
    </section>
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.72fr)]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">Customer Information</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <EnquiryField label="Full Name" value={draft.customer} />
            <EnquiryField label="Mobile Number" value={draft.mobile} />
            <EnquiryField label="Email Address" value={draft.email} />
            <EnquiryField label="Enquiry Date" value={formatDate(draft.created)} />
            <EnquiryField label="Customer Message" value={draft.message} wide />
          </dl>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">Package Information</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <EnquiryField label="Package Name" value={draft.package} />
            <EnquiryField label="Departure City" value={draft.city} />
            <EnquiryField label="Preferred Travel Date" value={formatDate(draft.date)} />
            <EnquiryField label="Number of Travellers" value={draft.travellers} />
          </dl>
        </section>
      </div>
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">Vendor Follow-up</h2>
          <div className="mt-5 space-y-4">
            <label className="block text-sm font-medium text-slate-700">Enquiry Status<select value={draft.status} onChange={e=>update("status",e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm">{statuses.map(item=><option key={item}>{item}</option>)}</select></label>
            <label className="block text-sm font-medium text-slate-700">Next Follow-up Date<input type="date" value={draft.follow||""} onChange={e=>update("follow",e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"/></label>
            <label className="block text-sm font-medium text-slate-700">Remarks<textarea value={draft.remarks||""} onChange={e=>update("remarks",e.target.value)} rows={5} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"/></label>
            <button type="button" onClick={save} className="w-full rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white">Save Follow-up</button>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Actions</h2>
          <div className="mt-4 grid gap-2">
            <a href={`tel:${draft.mobile}`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"><Phone size={16}/>Call Customer</a>
            <a href={`https://wa.me/91${draft.mobile}`} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"><MessageCircle size={16}/>WhatsApp</a>
            <button type="button" onClick={createQuotation} className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-600 bg-white px-4 py-2.5 text-sm font-semibold text-violet-700"><Plus size={16}/>Create Quotation</button>
          </div>
        </section>
      </div>
    </div>
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => navigate("/vendor/enquiries", { replace: true })}
        className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-violet-600"
      >
        Cancel
      </button>
    </div>
  </div>;
}
