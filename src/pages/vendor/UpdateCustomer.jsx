import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { Button } from "../../components/vendor/ui";
import useCustomers from "../../data/useCustomers";
import { updateDemoCustomer } from "../../data/customerDemo";
import { currentVendorScope } from "../../utils/vendorScope";

export default function UpdateCustomer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const scope = currentVendorScope();
  const { customer, loading } = useCustomers(id, true);
  const [values, setValues] = useState(null);
  const form = values || {
    name: customer?.name || "",
    mobile: customer?.mobile || "",
    email: customer?.email || "",
    address: customer?.address || "",
  };

  function change(event) {
    setValues({ ...form, [event.target.name]: event.target.value });
  }

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) return toast.error("Customer name is required.");
    if (!/^[+\d][\d\s-]{6,14}$/.test(form.mobile.trim())) return toast.error("Enter a valid mobile number.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return toast.error("Enter a valid email address.");
    updateDemoCustomer(scope.id, id, { name: form.name.trim(), mobile: form.mobile.trim(), email: form.email.trim(), address: form.address.trim() });
    toast.success("Customer updated successfully.");
    navigate("/vendor/customers", { replace: true, state: { demo: true } });
  }

  if (loading || (!customer && !loading)) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading customer…</div>;
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <p className="text-xs text-slate-500">Vendor Portal / Customers / Update Customer</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Update Customer</h1>
        <p className="mt-1 text-sm text-slate-500">Customer ID {id}</p>
      </div>
      {[
        ["name", "Customer name", "text"],
        ["mobile", "Mobile number", "tel"],
        ["email", "Email address", "email"],
      ].map(([name, label, type]) => (
        <label key={name} className="block text-sm font-medium text-slate-700">
          {label}
          <input name={name} type={type} required value={form[name]} onChange={change} className="mt-2 block w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-violet-600 focus:ring-4 focus:ring-violet-600/15" />
        </label>
      ))}
      <label className="block text-sm font-medium text-slate-700">
        Address
        <textarea name="address" rows={3} value={form.address} onChange={change} className="mt-2 block w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-violet-600 focus:ring-4 focus:ring-violet-600/15" />
      </label>
      <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
        <Button type="button" variant="secondary" onClick={() => navigate("/vendor/customers", { state: { demo: true } })}>Cancel</Button>
        <Button type="submit">Update Customer</Button>
      </div>
    </form>
  );
}
