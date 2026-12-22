import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Pencil, Save } from "lucide-react";
import { toast } from "react-toastify";
import { SalesField } from "../../components/vendor/SalesList";
import { Field, Input, Select, StatusBadge } from "../../components/vendor/ui";
import { activeQuotation, deleteQuotation, calculatePrice, costFields, quotationTones, readQuotations, saveQuotation } from "../../data/quotations";
import { formatDate } from "../../utils/formatters";
import { todayKey } from "../../utils/dateUtils";
import { demoDetail } from "../../data/customerDemo";
import { readEnquiries, isClosed } from "../../data/enquiries";
import { money, paise } from "../../data/customerPayments";
import { blockedDates, loadAvailableCatalog, packageTerms } from "../../services/vendorCatalog";

function formatCurrency(value) {
  if (value == null) return "—";
  return value < 0 ? "-" + money(paise(-value)) : money(paise(value));
}

const panel = "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const columns = "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.65fr)]";
const heading = "mb-5 text-base font-bold text-slate-900";
const secondary = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-violet-600";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 focus-visible:ring-2 focus-visible:ring-violet-500";

export default function QuotationDetails() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const preview = demoDetail(id, "quotations");
  const rows = preview ? [preview] : readQuotations();
  const quote = rows?.find((item) => String(item.id) === id);
  const enquiry = state?.fromEnquiry;
  function removeDraft() {
    if (!window.confirm("Delete this draft quotation?")) return;
    try {
      deleteQuotation(id);
      toast.success("Draft deleted");
      goBack();
    } catch (error) {
      toast.error(error.message);
    }
  }

  function goBack() {
    if (state?.fromCustomer || state?.fromQuotations || enquiry) navigate(-1);
    else navigate("/vendor/quotations", { replace: true });
  }

  function finishEdit() {
    setEditing(false);
    window.scrollTo(0, 0);
  }

  function showSaved(saved) {
    if (id) {
      finishEdit();
    } else {
      navigate(`/vendor/quotations/${encodeURIComponent(saved.id)}`, {
        replace: true,
        state: { fromQuotations: state?.fromQuotations, fromEnquiry: enquiry },
      });
    }
  }

  const back = (
    <button type="button" onClick={goBack} className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:underline">
      <ArrowLeft size={16} /> {state?.fromCustomer ? "Back to Customer" : enquiry ? "Back to Enquiry" : "Back to Quotations"}
    </button>
  );

  if (!rows || (id && !quote)) {
    return (
      <div className={panel}>
        {back}
        <h1 className="mt-5 text-xl font-bold text-slate-900">
          {rows ? "Quotation not found" : "Unable to load saved quotations"}
        </h1>
      </div>
    );
  }

  if (!id || (editing && quote.status === "Draft")) {
    return (
      <div className="space-y-6">
        {back}
        <NewQuotationForm
          key={id || "new"}
          quote={quote}
          enquiryId={state?.enquiryId}
          onCancel={editing ? finishEdit : goBack}
          onSaved={showSaved}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {back}
      <section className="overflow-hidden rounded-2xl border border-violet-800 bg-violet-800 px-5 py-6 shadow-sm sm:px-7">
        <p className="text-xs font-medium text-violet-200">Vendor Portal / Sales &amp; Customers / Quotation Management</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-sm text-violet-200">Quotation Details</p>
            <h1 className="mt-1 text-2xl font-bold text-white">{quote.id}</h1>
            <p className="mt-1 text-sm text-violet-200">{quote.customer} · {quote.package}</p>
          </div>
          <StatusBadge status={quote.status} tone={quotationTones[quote.status]} />
        </div>
      </section>

      <div className={columns}>
        <div className="min-w-0 space-y-6">
          <section className={panel}>
            <h2 className={heading}>Customer Information</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <SalesField label="Customer Name" value={quote.customer} />
              <SalesField label="Mobile" value={quote.mobile} />
              <SalesField label="Email" value={quote.email} wide />
              {quote.bookingId && <SalesField label="Booking ID" value={quote.bookingId} />}
              <SalesField label="Linked Enquiry" value={quote.enquiryId || "Direct quotation"} wide />
            </dl>
          </section>
          <section className={panel}>
            <h2 className={heading}>Package Information</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <SalesField label="Package Name" value={quote.package} wide />
              <SalesField label="Travel Date" value={formatDate(quote.date)} />
              <SalesField label="Travellers" value={quote.travellers} />
              <SalesField label="Price per Person" value={quote.pricePerPerson != null ? formatCurrency(quote.pricePerPerson) : "N/A"} />
              <SalesField label="Base Package Amount" value={quote.pricing?.base != null ? formatCurrency(quote.pricing.base) : (quote.amount != null ? formatCurrency(quote.amount) : "N/A")} />
            </dl>
          </section>
          <section className={panel}>
            <h2 className={heading}>Additional Charges</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              {costFields.map(([key, label]) => (
                <SalesField key={key} label={label} value={formatCurrency(Number(quote.pricing?.[key] || 0))} />
              ))}
              <SalesField label="Discount" value={formatCurrency(Number(quote.pricing?.discount || 0))} />
              <SalesField label="Tax" value={`${Number(quote.pricing?.tax || 0)}%`} />
            </dl>
          </section>
          <section className={panel}>
            <h2 className={heading}>Status History</h2>
            {Array.isArray(quote.statusHistory) && quote.statusHistory.length ? (
              <dl className="space-y-3 text-sm">
                {quote.statusHistory.map((entry, index) => (
                  <div key={`${entry.at || index}-${index}`} className="rounded-lg bg-slate-50 p-3">
                    <dt className="font-semibold text-slate-800">{entry.from || "New"} → {entry.to}</dt>
                    <dd className="mt-1 text-slate-500">{entry.reason} {entry.at ? formatDate(entry.at.slice(0, 10)) : ""}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="text-sm text-slate-500">No status history recorded.</p>}
          </section>
        </div>
        <section className={`${panel} xl:sticky xl:top-24`}>
          <h2 className={heading}>Quotation Summary</h2>
          <dl className="mb-5 grid gap-4 sm:grid-cols-2">
            <SalesField label="Created" value={formatDate(quote.created)} />
            <SalesField label="Valid Until" value={formatDate(quote.valid)} />
          </dl>
          <PricingSummary pricing={quote.pricing} amount={quote.amount} />
          {quote.status === "Draft" && (
            <>
            <button
              type="button"
              onClick={() => { setEditing(true); window.scrollTo(0, 0); }}
              className={`${primary} mt-5 w-full`}
            >
              <Pencil size={16} /> Edit Draft
            </button>
            <button type="button" className={secondary + " mt-3 w-full text-red-700"} onClick={removeDraft}>Delete Draft</button>
            </>
          )}
        </section>
      </div>
      <div className="flex justify-end">
        <button type="button" className={secondary} onClick={goBack}>Cancel</button>
      </div>
    </div>
  );
}

function PricingSummary({ pricing, amount }) {
  const totals = pricing && calculatePrice(pricing);
  const lines = pricing ? [
    ["Base Package Amount", Number(pricing.base || 0)],
    ...costFields.map(([key, label]) => [`Additional ${label}`, Number(pricing[key] || 0)]),
    ["Subtotal", totals.subtotal],
    ["Discount", -totals.discount],
    [`Tax (${Number(pricing.tax || 0)}%)`, totals.taxAmount],
  ] : [];

  return (
    <dl className="space-y-1 text-sm">
      {lines.map(([label, value]) => (
        <div key={label} className={`flex flex-wrap justify-between gap-x-3 rounded-lg px-3 py-2 ${label === "Subtotal" ? "mt-2 border-t border-slate-200 pt-3 font-semibold text-slate-900" : "text-slate-600"}`}>
          <dt>{label}</dt>
          <dd className="tabular-nums [overflow-wrap:anywhere]">{formatCurrency(value || 0)}</dd>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-50 p-4 font-semibold text-violet-700">
        <dt>Final Amount</dt>
        <dd aria-live="polite" className="text-xl font-bold tabular-nums [overflow-wrap:anywhere]">{formatCurrency(amount ?? totals?.amount)}</dd>
      </div>
    </dl>
  );
}


function NewQuotationForm({ quote, enquiryId, onCancel, onSaved }) {
  const [catalog, setCatalog] = useState(null);
  const [failure, setFailure] = useState("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const enquiries = readEnquiries();
  const quotes = readQuotations();
  const options = (enquiries || []).filter((row) => !isClosed(row) && quotes && !activeQuotation(row.id, quotes, quote?.id));
  const initialId = quote?.enquiryId || enquiryId || "";
  function fromEnquiry(row) {
    return {
      enquiryId: row?.id || "", customerId: row?.customerId || null, customer: row?.customer || "",
      mobile: row?.mobile || "", email: row?.email || "", packageId: row?.packageId || "",
      date: row?.date || "", travellers: row?.travellers || 1, pricing: {}, valid: "",
    };
  }
  const [draft, setDraft] = useState(() =>
    quote || { ...fromEnquiry(options.find((row) => row.id === initialId)), enquiryId: initialId });
  const enquiry = options.find((item) => item.id === draft.enquiryId);
  const packages = catalog?.filter((item) => item.status === "Published") || [];
  const pkg = packages.find((item) => item.id === draft.packageId);
  const today = todayKey();
  useEffect(() => {
    let mounted = true;
    loadAvailableCatalog().then((rows) => {
      if (mounted) {
        setCatalog(rows);
        setFailure("");
      }
    }).catch((err) => {
      if (mounted) setFailure(err.message || "Unable to load your packages.");
    });
    return () => { mounted = false; };
  }, [revision]);

  if (!quotes || (draft.enquiryId && !enquiry)) return (
    <div className={panel} role="alert">
      <p>This enquiry is unavailable, closed or already has an active quotation.</p>
      <button className={secondary + " mt-4"} type="button" onClick={onCancel}>Cancel</button>
    </div>
  );

  let blocked;
  try {
    blocked = blockedDates();
  } catch {
    return <div className={panel} role="alert">Unable to read calendar availability. Check your browser storage.</div>;
  }
  const terms = packageTerms(pkg, draft.date, draft.travellers, blocked);
  const pricing = { ...draft.pricing, base: terms.base };
  for (const key of terms.included) pricing[key] = 0;
  const change = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const input = (key) => ({
    value: (enquiry && ["customer", "email", "mobile"].includes(key) ? enquiry[key] : draft[key]) ?? "", onChange: (event) => change({ [key]: event.target.value }),
  });
  const submit = async (status) => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = await saveQuotation({ ...draft, pricing }, status);
      toast.success(status === "Draft" ? "Draft saved" : "Quotation marked as sent");
      onSaved(saved);
    } catch (error) {
      toast.error(error.message || "Unable to save quotation.");
      setRevision((value) => value + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); submit("Draft"); }}>
      <header>
        <h1 className="text-2xl font-bold text-slate-900">{quote ? "Edit Draft" : "Create Quotation"}</h1>
        <p className="mt-1 text-sm text-slate-500">Saved in this browser. Marking a quotation as sent records its status only.</p>
      </header>
      <fieldset disabled={saving} className={columns + " min-w-0"}>
        <div className="min-w-0 space-y-5">
          <section className={panel}>
            <h2 className={heading}>Customer Information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Linked Enquiry" className="min-w-0 sm:col-span-2">
                <Select value={draft.enquiryId || ""} disabled={Boolean(initialId) || !enquiries}
                  onChange={(event) => change(fromEnquiry(options.find((row) => row.id === event.target.value)))}>
                  <option value="">Direct quotation</option>
                  {options.map((row) => <option value={row.id} key={row.id}>{row.id} · {row.customer} · {row.package}</option>)}
                </Select>
              </Field>
              {!enquiries && <p role="alert" className="text-sm text-red-700">Saved enquiries are unavailable.</p>}
              <Field label="Customer Name"><Input {...input("customer")} required readOnly={Boolean(enquiry)} /></Field>
              <Field label="Mobile"><Input {...input("mobile")} type="tel" readOnly={Boolean(enquiry)} /></Field>
              <Field label="Email" className="sm:col-span-2"><Input {...input("email")} type="email" readOnly={Boolean(enquiry)} /></Field>
            </div>
          </section>
          <section className={panel}>
            <h2 className={heading}>Package Information</h2>
            {failure ? <p role="alert" className="mb-3 text-sm text-red-700">{failure}{" "}
              <button type="button" className="underline" onClick={() => setRevision(revision + 1)}>Retry</button>
            </p> : !catalog ? <p role="status" className="mb-3 text-sm">Checking your packages…</p> :
              !packages.length && <p className="mb-3 text-sm">No published packages available.</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Package" className="min-w-0 sm:col-span-2">
                <Select required value={draft.packageId || ""} disabled={Boolean(enquiry) || !packages.length}
                  onChange={(event) => change({ packageId: event.target.value, date: "", pricing: {} })}>
                  <option value="">{draft.packageId && !pkg ? "Package unavailable" : "Select a package"}</option>
                  {packages.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
                </Select>
              </Field>
              <Field label="Travel Date">
                <Select {...input("date")} required disabled={!pkg}>
                  <option value="">Select a departure</option>
                  {terms.days.filter((day) => day >= today).map((day) => (
                    <option value={day} key={day} disabled={blocked.includes(day)}>{formatDate(day)}{blocked.includes(day) && " (Blocked)"}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Travellers"><Input {...input("travellers")} required type="number" min="1" step="1" /></Field>
              <Field label="Valid Until"><Input {...input("valid")} required type="date" min={today} max={draft.date || undefined} /></Field>
              <SalesField label={terms.fixed ? "Fixed Price" : "Price per Person"} value={pkg ? formatCurrency(terms.price) : "—"} />
              {catalog && draft.packageId && <p className={`sm:col-span-2 text-sm ${terms.error ? "text-red-700" : "text-slate-600"}`} role="status">
                {terms.error || `${terms.seats} seats available. This quotation does not reserve seats.`}
              </p>}
            </div>
          </section>
          <section className={panel}>
            <h2 className={heading}>Additional Charges</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {[...costFields, ["discount", "Discount (₹)"], ["tax", "Tax (%)"]].map(([key, label]) => (
                <Field key={key} label={label} hint={terms.included.has(key) ? "Included in package price" : undefined}>
                  <Input type="number" step="0.01" min="0" max={key === "tax" ? 100 : undefined}
                    value={pricing[key] ?? ""} placeholder="0" disabled={terms.included.has(key)}
                    onChange={(event) => change({ pricing: { ...pricing, [key]: event.target.value } })} />
                </Field>
              ))}
            </div>
          </section>
        </div>
        <section className={panel + " xl:sticky xl:top-24"}>
          <h2 className={heading}>Quotation Summary</h2>
          <PricingSummary pricing={pricing} />
          <div className="mt-5 flex flex-wrap gap-3">
            <button className={secondary + " disabled:opacity-50"} type="submit" disabled={Boolean(terms.error || failure)}>
              <Save size={16} /> Save Draft
            </button>
            <button className={primary + " disabled:opacity-50"} type="button" disabled={Boolean(terms.error || failure)}
              onClick={() => submit("Sent")}><Check size={16} /> Mark as Sent</button>
            <button className={secondary} type="button" onClick={onCancel}>Cancel</button>
          </div>
        </section>
      </fieldset>
    </form>
  );
}
