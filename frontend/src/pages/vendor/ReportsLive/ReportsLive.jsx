import { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "react-toastify";
import { PRESETS } from "../../../utils/reportsConfig";
import { resolveRange, todayKey, validateCustomRange } from "../../../utils/dateUtils";
import { BarChart, DonutChart, HBarChart } from "../Reports & Analytics/Charts";
import { Card, DataTable, EmptyState, ErrorState, Skeleton } from "../Reports & Analytics/ui";
import { VIEWS } from "./views";
import { exportExcel, exportPdf } from "./exportLive";

const COLORS = [["stroke-violet-500", "bg-violet-500"], ["stroke-emerald-500", "bg-emerald-500"], ["stroke-blue-500", "bg-blue-500"], ["stroke-rose-500", "bg-rose-500"]];
const button = "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50";
const idle = "border-gray-200 bg-white text-gray-700 hover:bg-violet-50";

function Chart({ chart }) {
  const { type, title, data, format, formatAxis } = chart;
  if (type === "bar") return <BarChart label={title} data={data} format={format} formatAxis={formatAxis} />;
  if (type === "hbar") return <HBarChart data={data} format={format} />;
  const segments = data.map((s, i) => ({ ...s, stroke: COLORS[i % 4][0], dot: COLORS[i % 4][1] }));
  return <DonutChart segments={segments} centerValue={data.reduce((t, s) => t + s.value, 0)} centerLabel="total" />;
}

function Report({ section }) {
  const view = VIEWS[section] || VIEWS.overview;
  const [preset, setPreset] = useState("last7");
  const [draft, setDraft] = useState(() => ({ from: todayKey(), to: todayKey() }));
  const [custom, setCustom] = useState(draft);
  const [dateError, setDateError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({});

  const range = !view.dated || preset === "all" ? {} : resolveRange(preset, custom);
  const { from, to } = range;
  const requestKey = `${from}|${to}|${attempt}`;

  useEffect(() => {
    let active = true;
    view.load({ from, to }).then(
      (data) => active && setResult({ key: requestKey, report: view.build(data) }),
      (error) => active && setResult({ key: requestKey, error }),
    );
    return () => { active = false; };
  }, [view, from, to, requestKey]);

  const loading = result.key !== requestKey;
  const report = loading ? null : result.report;
  const empty = report && report.tables.every((t) => !t.rows.length) && report.charts.every((c) => c.data.every((p) => !p.value));
  const period = !view.dated ? "All time" : preset === "all" ? "All time" : `${from} to ${to}`;

  async function download(run) {
    try {
      await run(view.title, period, report);
    } catch {
      toast.error("Unable to export this report.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-violet-700">{view.title}</p>
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Reports &amp; Analytics</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" className={`${button} ${idle}`} disabled={!report || empty} onClick={() => download(exportPdf)}><Download size={16} />Export PDF</button>
          <button type="button" className={`${button} ${idle}`} disabled={!report || empty} onClick={() => download(exportExcel)}><FileSpreadsheet size={16} />Export Excel</button>
        </div>
      </header>

      {view.dated ? (
        <Card title="Reporting period">
          <div className="flex flex-wrap items-center gap-2">
            {[...PRESETS, { id: "all", label: "All time" }].map((p) => (
              <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => { setPreset(p.id); setDateError(null); }}
                className={`${button} ${preset === p.id ? "border-violet-700 bg-violet-700 text-white" : idle}`}>{p.label}</button>
            ))}
          </div>
          {preset === "custom" && (
            <div className="mt-3 flex flex-wrap items-end gap-3">
              {["from", "to"].map((field) => (
                <label key={field} className="text-xs text-gray-500">{field === "from" ? "Start date" : "End date"}
                  <input type="date" value={draft[field]} onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} className="mt-1 block h-10 rounded-lg border border-gray-300 px-3 text-sm text-gray-800" />
                </label>
              ))}
              <button type="button" className={`${button} ${idle}`} onClick={() => {
                const problem = validateCustomRange(draft);
                setDateError(problem);
                if (!problem) setCustom(draft);
              }}>Apply</button>
            </div>
          )}
          {dateError && <p role="alert" className="mt-2 text-sm text-red-700">{dateError}</p>}
        </Card>
      ) : <p className="text-sm text-gray-500">All-time figures. Open a report to filter by date.</p>}

      {loading && <div role="status" aria-label="Loading report" className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-60 w-full" /></div>}
      {!loading && result.error && <ErrorState message={result.error.message} onRetry={() => setAttempt(attempt + 1)} />}
      {report && (
        <>
          {report.stats.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {report.stats.map(([label, value, hint]) => (
                <Card key={label}>
                  <p className="text-sm text-gray-600">{label}</p>
                  <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
                  {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
                </Card>
              ))}
            </div>
          )}
          {empty ? <Card><EmptyState /></Card> : (
            <>
              <div className="grid gap-4 xl:grid-cols-2">
                {report.charts.map((chart) => <Card key={chart.title} title={chart.title}><Chart chart={chart} /></Card>)}
              </div>
              {report.tables.map((table) => (
                <Card key={table.title} title={table.title}>
                  {table.rows.length ? <DataTable caption={table.title} columns={table.columns} rows={table.rows} rowKey={(_, i) => i} /> : <EmptyState compact />}
                </Card>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function ReportsLive({ section = "overview" }) {
  return <Report key={section} section={section} />;
}
export const LiveExpenseReport = () => <ReportsLive section="expenses" />;
export const LiveProfitLossReport = () => <ReportsLive section="profit-loss" />;
