import { Download } from "lucide-react";
import { toast } from "react-toastify";

const rupee = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const rows = [
  { id:"TRIP-101", package:"Kashmir Paradise", date:"2026-12-24", hotel:45000, transport:22000, food:18000, other:9000, total:94000, paid:65000, pending:29000 },
  { id:"TRIP-102", package:"Goa Beach Escape", date:"2027-01-10", hotel:32000, transport:15000, food:12000, other:6000, total:65000, paid:65000, pending:0 },
];

export default function ExpenseReport() {
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const paid = rows.reduce((sum, row) => sum + row.paid, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div><p className="text-sm text-slate-500">Vendor Portal / Reports & Analytics</p><h1 className="text-2xl font-bold">Expense Report</h1></div>
        <button onClick={() => toast.info("PDF/Excel export is available when report export APIs are connected")} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm"><Download size={16}/>Export</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[["Total Expenses", rupee(total)], ["Total Paid", rupee(paid)], ["Outstanding", rupee(total-paid)], ["Average / Trip", rupee(total/rows.length)]].map(([label, value]) =>
          <div key={label} className="rounded-2xl border bg-white p-5"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-xl font-bold text-violet-700">{value}</p></div>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-56 rounded-2xl border bg-white p-5">
          <p className="font-semibold">Category-wise Expenses</p>
          <div className="mt-5 space-y-3 text-sm">
            {[["Hotel",77000],["Transportation",37000],["Food",30000],["Other",15000]].map(([label, value]) =>
              <div key={label}>
                <div className="flex justify-between"><span>{label}</span><span>{rupee(value)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-violet-500" style={{ width: `${Math.min(100, value / 770)}%` }}/></div>
              </div>
            )}
          </div>
        </div>
        <div className="h-56 rounded-2xl border bg-white p-5">
          <p className="font-semibold">Monthly Expense Trends</p>
          <div className="mt-8 flex h-32 items-end gap-6">
            {[55,72,48,84].map((value, index) => <div key={index} className="flex flex-1 flex-col justify-end"><div className="rounded-t bg-violet-400" style={{height:`${value}%`}}/><span className="mt-2 text-center text-xs text-slate-500">M{index+1}</span></div>)}
          </div>
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-white p-4">
        <table className="w-full min-w-[1050px] text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["Trip ID","Package","Departure","Hotel","Transportation","Food","Other","Total","Paid","Pending"].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id} className="border-t">
            <td className="px-3 py-3">{row.id}</td><td className="px-3 py-3">{row.package}</td><td className="px-3 py-3">{row.date}</td>
            <td className="px-3 py-3">{rupee(row.hotel)}</td><td className="px-3 py-3">{rupee(row.transport)}</td><td className="px-3 py-3">{rupee(row.food)}</td><td className="px-3 py-3">{rupee(row.other)}</td>
            <td className="px-3 py-3">{rupee(row.total)}</td><td className="px-3 py-3">{rupee(row.paid)}</td><td className="px-3 py-3">{rupee(row.pending)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
