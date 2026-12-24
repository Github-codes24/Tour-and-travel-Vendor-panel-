import { useEffect, useState } from "react";
import { initialCustomers, loadCustomers } from "../services/vendorCustomersService";
import { currentVendorScope, recordId } from "../utils/vendorScope";

export default function useCustomers(id, demo = false) {
  const vendor = currentVendorScope()?.id;
  const invalid = id !== undefined && (!id || recordId(id) !== id);
  const [version, setVersion] = useState(0);
  const retry = () => setVersion((v) => v + 1);
  const key = JSON.stringify([vendor, id, demo]);
  const [result, setResult] = useState(() => ({ key, ...(!invalid && initialCustomers(id, demo)) }));

  useEffect(() => {
    if (invalid) return;
    if (demo) {
      setResult({ key, ...initialCustomers(id, true) });
      const refresh = () => setResult({ key, ...initialCustomers(id, true) });
      window.addEventListener("customer-demo-updated", refresh);
      window.addEventListener("storage", refresh);
      return () => {
        window.removeEventListener("customer-demo-updated", refresh);
        window.removeEventListener("storage", refresh);
      };
    }
    let mounted = true;
    const checkVendor = () => {
      if (vendor !== currentVendorScope()?.id) retry();
    };
    window.addEventListener("storage", retry);
    const refresh = () => { if (!document.hidden) retry(); };
    const timer = window.setInterval(refresh, 60000);
    const events = ["sales:updated", "bookings:updated", "payments:updated", "focus"];
    events.forEach((name) => window.addEventListener(name, retry));
    window.addEventListener("vendor-profile-updated", checkVendor);
    queueMicrotask(() => {
      if (!mounted) return;
      const publish = (data) => setResult({ key, ...data });
      if (!vendor) publish(initialCustomers(id));
      else loadCustomers(id, () => mounted, publish);
    });
    return () => {
      mounted = false;
      window.removeEventListener("storage", retry);
      window.clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, retry));
      window.removeEventListener("vendor-profile-updated", checkVendor);
    };
  }, [id, invalid, key, vendor, demo, version]);

  const data = invalid ? {} : result.key === key ? result : initialCustomers(id, demo);
  return { issues: {}, ...data, retry };
}
