import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Eye } from "lucide-react";
import { toast } from "react-toastify";

const initial=[
 {id:"QT-3001",customer:"Amit Sharma",package:"Kashmir Paradise",date:"2026-02-15",travellers:4,amount:180000,created:"2026-12-20",valid:"2026-12-30",status:"Sent"},
 {id:"QT-3002",customer:"Neha Patel",package:"Goa Beach Escape",date:"2026-03-10",travellers:2,amount:85000,created:"2026-12-19",valid:"2026-12-29",status:"Draft"},
];
const rupee=n=>`₹${Number(n||0).toLocaleString("en-IN")}`;
export default function Quotations(){
 const [rows,setRows]=useState(()=>JSON.parse(localStorage.getItem("vendor_quotations")||"null")||initial);
 const [query,setQuery]=useState(""); const [tab,setTab]=useState("All"); const [form,setForm]=useState(false);
 const [draft,setDraft]=useState({customer:"",mobile:"",email:"",package:"",travelDate:"",travellers:1,hotel:0,transport:0,food:0,sightseeing:0,discount:0,tax:0});
 useEffect(()=>{
   const raw=localStorage.getItem("vendor_selected_enquiry");
   if(!raw)return;
   try{
     const enquiry=JSON.parse(raw);
     queueMicrotask(() => {
       setDraft(current=>({...current,customer:enquiry.customer||"",mobile:enquiry.mobile||"",email:enquiry.email||"",package:enquiry.package||"",travelDate:enquiry.date||"",travellers:Number(enquiry.travellers)||1}));
       setForm(true);
       localStorage.removeItem("vendor_selected_enquiry");
     });
   }catch{
     // Ignore invalid handoff data; quotation remains usable manually.
   }
 },[]);
 const filtered=useMemo(()=>rows.filter(r=>`${r.id} ${r.customer} ${r.package}`.toLowerCase().includes(query.toLowerCase())&&(tab==="All"||r.status===tab)),[rows,query,tab]);
 const subtotal=Number(draft.hotel)+Number(draft.transport)+Number(draft.food)+Number(draft.sightseeing);
 const final=Math.max(0,subtotal-Number(draft.discount))* (1+Number(draft.tax)/100);
 const save=(draftMode)=>{if(!draft.customer||!draft.package){toast.error("Customer and package are required");return;}const r={id:`QT-${3000+rows.length+1}`,customer:draft.customer,package:draft.package,date:draft.travelDate,travellers:draft.travellers,amount:Math.round(final),created:new Date().toISOString().slice(0,10),valid:draft.validUntil||"",status:draftMode?"Draft":"Sent"};const next=[r,...rows];setRows(next);localStorage.setItem("vendor_quotations",JSON.stringify(next));setForm(false);toast.success(draftMode?"Draft saved":"Quotation sent");};
 return <div className="space-y-6">
  <div className="flex items-end justify-between gap-4"><div><p className="text-sm text-slate-500">Vendor Portal / Sales & Customers</p><h1 className="text-2xl font-bold">Quotation Management</h1></div><button onClick={()=>setForm(true)} className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16}/>Create Quotation</button></div>
  <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">{["Total","Draft","Sent","Accepted","Converted","Expired"].map(x=><div key={x} className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">{x}</p><p className="mt-2 text-xl font-bold text-violet-700">{x==="Total"?rows.length:rows.filter(r=>r.status===x).length}</p></div>)}</div>
  <div className="flex gap-2 overflow-x-auto border-b">{["All","Draft","Sent","Accepted","Rejected","Expired","Converted"].map(x=><button key={x} onClick={()=>setTab(x)} className={`px-3 py-3 text-sm font-semibold ${tab===x?"border-b-2 border-violet-600 text-violet-700":"text-slate-500"}`}>{x==="All"?"All Quotations":x}</button>)}</div>
  <div className="rounded-2xl border bg-white p-4 shadow-sm"><div className="mb-4 flex gap-3"><div className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search quotation" className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm"/></div></div><div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["Quotation ID","Customer","Package","Travel Date","Travellers","Amount","Created","Valid Until","Status","Actions"].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{filtered.map(r=><tr key={r.id} className="border-t"><td className="px-3 py-3">{r.id}</td><td className="px-3 py-3">{r.customer}</td><td className="px-3 py-3">{r.package}</td><td className="px-3 py-3">{r.date}</td><td className="px-3 py-3">{r.travellers}</td><td className="px-3 py-3 font-medium">{rupee(r.amount)}</td><td className="px-3 py-3">{r.created}</td><td className="px-3 py-3">{r.valid}</td><td className="px-3 py-3">{r.status}</td><td className="px-3 py-3"><Eye size={17}/></td></tr>)}</tbody></table>{!filtered.length&&<p className="py-10 text-center text-slate-500">No quotations found.</p>}</div></div>
  {form&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"><div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6"><h2 className="text-xl font-bold">Create Quotation</h2>
   <div className="mt-5 grid gap-4 sm:grid-cols-3">{[["Customer Name","customer","text"],["Mobile","mobile","tel"],["Email","email","email"],["Package Name","package","text"],["Travel Date","travelDate","date"],["Travellers","travellers","number"]].map(([l,k,t])=>{return <label key={k} className="text-sm">{l}<input type={t} min={t==="number"?1:undefined} value={draft[k]} onChange={e=>setDraft({...draft,[k]:t==="number"?Number(e.target.value):e.target.value})} className="mt-1 w-full rounded-lg border p-2"/></label>})}</div>
   <h3 className="mt-6 font-semibold">Pricing</h3><div className="mt-3 grid gap-4 sm:grid-cols-3">{[["Hotel","hotel"],["Transport","transport"],["Food","food"],["Sightseeing","sightseeing"],["Discount","discount"],["Tax (%)","tax"]].map(([l,k])=> <label key={k} className="text-sm">{l}<input type="number" min="0" value={draft[k]} onChange={e=>setDraft({...draft,[k]:Number(e.target.value)})} className="mt-1 w-full rounded-lg border p-2"/></label>)}</div>
   <div className="mt-5 rounded-xl bg-violet-50 p-4"><p className="text-sm">Subtotal: {rupee(subtotal)}</p><p className="mt-1 text-lg font-bold text-violet-700">Final amount: {rupee(final)}</p></div>
   <label className="mt-4 block text-sm">Validity Date<input type="date" value={draft.validUntil||""} onChange={e=>setDraft({...draft,validUntil:e.target.value})} className="mt-1 rounded-lg border p-2"/></label>
   <div className="mt-6 flex justify-end gap-2"><button onClick={()=>setForm(false)} className="rounded-xl border px-4 py-2">Cancel</button><button onClick={()=>save(true)} className="rounded-xl border px-4 py-2">Save Draft</button><button onClick={()=>save(false)} className="rounded-xl bg-violet-700 px-4 py-2 font-semibold text-white">Send</button></div>
  </div></div>}
 </div>;
}
