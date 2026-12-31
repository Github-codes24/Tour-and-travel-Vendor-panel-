import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Mail,
  Phone,
  AlertCircle,
  Bell,
  Monitor,
  LogOut,
  UserX,
  Trash2,
  CheckCircle2,
  Circle,
  Smartphone,
} from "lucide-react";
import { clearVendorSession } from "../../utils/vendorAuthStorage";
import { changePassword, fetchSettings, saveSettings } from "../../services/vendorSettingsService";

const UNAVAILABLE = "Not available yet: the server has no endpoint for this.";

// Only items with a `field` are stored by the backend.
const NOTIFICATION_ITEMS = [
  { key: "booking", label: "Booking updates", desc: "New bookings, cancellations and changes." },
  { key: "payment", label: "Payment and payout updates", desc: "Payments received and payouts processed." },
  { key: "package", label: "Package approval updates", desc: "When a package is approved or needs changes." },
  { key: "support", label: "Support ticket replies", desc: "Replies from the support team on your tickets." },
  { key: "email", field: "emailNotifications", label: "Email notifications", desc: "Receive updates by email." },
  { key: "sms", field: "smsNotifications", label: "SMS notifications", desc: "Receive updates by text message." },
  { key: "alerts", field: "loginAlerts", label: "Login alerts", desc: "Alert me about new sign-ins." },
];

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */
function Card({ icon: Icon, title, subtitle, children, tone = "default" }) {
  const iconTone =
    tone === "danger" ? "bg-red-50 text-red-600" : "bg-violet-50 text-violet-600";
  return (
    <section
      className={`rounded-xl border bg-white shadow-sm ${
        tone === "danger" ? "border-red-200" : "border-gray-200"
      }`}
    >
      <header className="flex items-start gap-3 border-b border-gray-100 px-5 py-4 sm:px-6">
        <span className={`mt-0.5 rounded-lg p-2 ${iconTone}`}>
          <Icon size={18} />
        </span>
        <div>
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
        </div>
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-violet-600" : "bg-gray-300"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function PasswordField({ id, label, value, onChange, error, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className={`w-full rounded-lg border px-3.5 py-2.5 pr-11 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 ${
            error
              ? "border-red-400 focus:ring-red-200"
              : "border-gray-300 focus:border-violet-500 focus:ring-violet-100"
          }`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-gray-400 hover:text-gray-600"
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;
  const isError = toast.type === "error";
  return (
    <div
      role="status"
      className={`fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${
        isError ? "bg-red-600" : "bg-gray-900"
      }`}
    >
      {isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
      {toast.message}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Password & Security                                              */
/* ------------------------------------------------------------------ */
const PASSWORD_RULES = [
  { id: "len", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { id: "lower", label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { id: "num", label: "One number", test: (p) => /\d/.test(p) },
  { id: "sym", label: "One special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function PasswordSecurityCard({ notify, profile, twoFactorEnabled }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const passed = useMemo(
    () => PASSWORD_RULES.filter((r) => r.test(form.next)).length,
    [form.next]
  );
  const strength = passed <= 2 ? "Weak" : passed <= 4 ? "Okay" : "Strong";
  const strengthColor = passed <= 2 ? "bg-red-500" : passed <= 4 ? "bg-amber-500" : "bg-green-500";

  const validate = () => {
    const e = {};
    if (form.next.length > 128) e.next = "Use at most 128 characters.";
    if (!form.current) e.current = "Enter your current password.";
    if (passed < PASSWORD_RULES.length) e.next = "New password doesn't meet all the rules below.";
    if (form.next && form.next === form.current)
      e.next = "New password must be different from the current one.";
    if (form.confirm !== form.next) e.confirm = "Passwords don't match.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await changePassword({ currentPassword: form.current, newPassword: form.next });
      setForm({ current: "", next: "", confirm: "" });
      setErrors({});
      notify("Password changed successfully.");
    } catch (error) {
      if (error.status === 401) return navigate("/login", { replace: true });
      if (/current password/i.test(error.message)) setErrors({ current: error.message });
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const contactRows = [
    { type: "email", icon: Mail, label: "Email", value: profile.email || "Not provided" },
    { type: "mobile", icon: Phone, label: "Mobile", value: profile.mobileNumber || "Not provided" },
  ];

  return (
    <Card
      icon={Lock}
      title="Password & Security"
      subtitle="Change your password and check your contact verification."
    >
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-3">
        <PasswordField
          id="current-password"
          label="Current password"
          value={form.current}
          onChange={set("current")}
          error={errors.current}
          autoComplete="current-password"
        />
        <PasswordField
          id="new-password"
          label="New password"
          value={form.next}
          onChange={set("next")}
          error={errors.next}
          autoComplete="new-password"
        />
        <PasswordField
          id="confirm-password"
          label="Confirm new password"
          value={form.confirm}
          onChange={set("confirm")}
          error={errors.confirm}
          autoComplete="new-password"
        />

        {form.next && (
          <div className="md:col-span-3">
            <div className="mb-2 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                <div
                  className={`h-full transition-all ${strengthColor}`}
                  style={{ width: `${(passed / PASSWORD_RULES.length) * 100}%` }}
                />
              </div>
              <span className="text-xs font-medium text-gray-600">{strength}</span>
            </div>
            <ul className="grid gap-1 sm:grid-cols-2">
              {PASSWORD_RULES.map((r) => {
                const ok = r.test(form.next);
                return (
                  <li
                    key={r.id}
                    className={`flex items-center gap-1.5 text-xs ${ok ? "text-green-700" : "text-gray-500"}`}
                  >
                    {ok ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                    {r.label}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="md:col-span-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {saving ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>

      <hr className="my-6 border-gray-100" />

   
<h3 className="mb-4 text-base font-semibold text-gray-900">
  Account security
</h3>

<ul className="overflow-hidden rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
  {contactRows.map((row) => (
    <li
      key={row.type}
      className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-gray-50/70 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-50">
          <row.icon size={19} strokeWidth={1.8} className="text-gray-500" />
        </div>

        <div className="min-w-0">
          <p className="mb-1 text-xs font-medium text-gray-500">
            {row.label}
          </p>
          <p className="break-all text-sm font-semibold text-gray-900 sm:text-[15px]">
            {row.value}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pl-[52px] sm:pl-0">
        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">Verification unavailable</span>
        <button
          type="button"
          disabled
          title={UNAVAILABLE}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-violet-600 px-3.5 py-2 text-sm font-semibold text-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Verify now
        </button>
      </div>
    </li>
  ))}

  <li className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-gray-50/70 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-50">
        <ShieldCheck size={19} strokeWidth={1.8} className="text-gray-500" />
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">
          Two-factor authentication
        </p>
        <p className="mt-1 text-xs leading-5 text-gray-500 sm:text-sm">
          Extra sign-in protection with a one-time code. Not available yet: sign-in does not check a code.
        </p>
      </div>
    </div>

    <div className="flex shrink-0 items-center gap-3 pl-[52px] sm:pl-0">
      <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${twoFactorEnabled ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600"}`}>
        {twoFactorEnabled ? "Enabled" : "Disabled"}
      </span>
      <Toggle checked={twoFactorEnabled} onChange={() => {}} disabled label="Two-factor authentication" />
    </div>
  </li>
</ul>

    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Notifications                                                    */
/* ------------------------------------------------------------------ */
function NotificationsCard({ notify, settings, onSaved }) {
  const toPrefs = (source) => Object.fromEntries(
    NOTIFICATION_ITEMS.map((item) => [item.key, Boolean(item.field && source?.[item.field])]),
  );
  const navigate = useNavigate();
  const [saved, setSaved] = useState(() => toPrefs(settings));
  const [prefs, setPrefs] = useState(() => toPrefs(settings));
  const [saving, setSaving] = useState(false);

  const dirty = JSON.stringify(saved) !== JSON.stringify(prefs);

  const save = async () => {
    setSaving(true);
    try {
      const body = Object.fromEntries(
        NOTIFICATION_ITEMS.filter((item) => item.field).map((item) => [item.field, prefs[item.key]]),
      );
      const result = await saveSettings(body);
      setSaved(toPrefs(result));
      setPrefs(toPrefs(result));
      onSaved(result);
      notify("Notification preferences saved");
    } catch (error) {
      if (error.status === 401) return navigate("/login", { replace: true });
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      icon={Bell}
      title="Notifications"
      subtitle="Choose which updates you want to receive."
    >
      <ul className="divide-y divide-gray-100">
        {NOTIFICATION_ITEMS.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-4 py-3.5 first:pt-0">
            <div>
              <p className="text-sm font-medium text-gray-900">{item.label}</p>
              <p className="text-xs text-gray-500">{item.desc}{!item.field && " Not available yet."}</p>
            </div>
            <Toggle
              checked={prefs[item.key]}
              onChange={(v) => setPrefs((p) => ({ ...p, [item.key]: v }))}
              label={item.label}
              disabled={!item.field || saving}
            />
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={save}
          disabled={!dirty || saving}
          className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save preferences"}
        </button>
        {dirty && (
          <button
            onClick={() => setPrefs(saved)}
            className="text-sm font-medium text-gray-600 hover:text-gray-900"
          >
            Discard changes
          </button>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Login Sessions                                                   */
/* ------------------------------------------------------------------ */
function SessionsCard({ lastLoginAt }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);

  const lastLogin = lastLoginAt
    ? new Date(lastLoginAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "not recorded";
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "Browser";

  // The backend has no logout endpoint: signing out removes this device's token.
  const logout = () => {
    setBusy("current");
    clearVendorSession();
    navigate("/login", { replace: true });
  };

  return (
    <Card
      icon={Monitor}
      title="Login Sessions"
      subtitle="See where you're signed in and end sessions you don't recognise."
    >
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 p-4">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-gray-100 p-2 text-gray-600">
            <Smartphone size={18} />
          </span>
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-gray-900">
              {browser}
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                This device
              </span>
            </p>
            <p className="text-xs text-gray-500">
              Last login {lastLogin}
            </p>
          </div>
        </div>
        <button
          onClick={logout}
          disabled={busy !== null}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          <LogOut size={16} />
          {busy === "current" ? "Logging out…" : "Log out"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          Ending every session at once is not available yet.
        </p>
        <button
          disabled
          title={UNAVAILABLE}
          className="text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-60"
        >
          Log out from all devices
        </button>
      </div>

    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Account Management                                               */
/* ------------------------------------------------------------------ */
const REQUESTS = {
  deactivate: { icon: UserX, title: "Deactivate account", desc: "Hide your listings and pause bookings. You can ask to reactivate later." },
  delete: { icon: Trash2, title: "Delete account", desc: "Permanently remove your vendor account and data after review." },
};

function AccountManagementCard() {
  return (
    <Card
      icon={UserX}
      tone="danger"
      title="Account Management"
      subtitle="Online account requests are not available yet. Please raise a support ticket."
    >
      <ul className="divide-y divide-gray-100">
        {Object.entries(REQUESTS).map(([key, r]) => (
          <li key={key} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
            <div className="flex items-start gap-3">
              <r.icon size={18} className="mt-0.5 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-900">{r.title}</p>
                <p className="max-w-md text-xs text-gray-500">{r.desc}</p>
              </div>
            </div>
            <button
              type="button"
              disabled
              title={UNAVAILABLE}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {key === "delete" ? "Request deletion" : "Request deactivation"}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function SecuritySettings() {
  const [toast, setToast] = useState(null);
  const notify = (message, type = "success") => setToast({ message, type });
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchSettings().then(
      (result) => active && setData(result),
      (error) => {
        if (!active) return;
        if (error.status === 401) navigate("/login", { replace: true });
        else setLoadError(error.message);
      },
    );
    return () => { active = false; };
  }, [attempt, navigate]);

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Security & Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your password, notifications, sessions and account.
        </p>
      </div>

      {!data ? (
        loadError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {loadError}{" "}
            <button type="button" className="font-semibold underline" onClick={() => { setLoadError(""); setAttempt((n) => n + 1); }}>Retry</button>
          </div>
        ) : (
          <p role="status" className="rounded-xl bg-white p-5 text-slate-500">Loading settings…</p>
        )
      ) : (
        <>
          <PasswordSecurityCard notify={notify} profile={data.profile} twoFactorEnabled={Boolean(data.settings?.twoFactorEnabled)} />
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <NotificationsCard notify={notify} settings={data.settings} onSaved={(settings) => setData((d) => ({ ...d, settings }))} />
            <SessionsCard lastLoginAt={data.security?.lastLoginAt} />
          </div>
          <AccountManagementCard />
        </>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}