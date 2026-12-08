import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Loader2,
  LockKeyhole,
  MailCheck,
  MapPin,
  ShieldCheck,
  Upload,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "react-toastify";
import Safar2YouSidebar from "../../assets/Safar2YouSidebar.png";
import travelImage from "../../assets/dashboard-travel.jpg";
import {
  forgotPasswordVendor,
  loginVendor,
  registerVendor,
  resetPasswordVendor,
} from "../../services/vendorAuthService";
import { saveVendorSession } from "../../utils/vendorAuthStorage";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

// Dev shortcut. Production la false thev; local testing sathi true kar.
const SHOW_PREVIEW_LINK = false;

const inputClass =
  "block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-violet-600 focus:ring-4 focus:ring-violet-600/15";

// "block" must: label inline asel tar space-y / margin kaam karat nahi
const labelClass = "block text-sm font-medium text-slate-700";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-800 focus:outline-none focus:ring-4 focus:ring-violet-600/30 disabled:cursor-not-allowed disabled:opacity-70";

const features = [
  {
    icon: CalendarCheck,
    title: "Simple bookings",
    text: "Track every enquiry and confirmed trip in one place.",
  },
  {
    icon: Wallet,
    title: "Trusted payouts",
    text: "Verified bank accounts and clear settlement records.",
  },
  {
    icon: BarChart3,
    title: "Real-time insights",
    text: "Sales, departures and reviews, always up to date.",
  },
];

/* ------------------------------------------------------------------ */
/* Shared UI                                                           */
/* ------------------------------------------------------------------ */

/**
 * Brand logo.
 * Keep the transparent PNG itself. On the dark brand panel it sits
 * directly on the photo; a white drop-shadow glow follows the logo shape.
 */
function BrandLogo({ variant = "plain", className = "" }) {
  const isCard = variant === "card";

  return (
    <img
      src={Safar2YouSidebar}
      alt="Safar2You"
      className={[
        "select-none object-contain bg-transparent",
        isCard
          ? "h-14 w-auto max-w-full drop-shadow-[0_0_14px_rgba(255,255,255,0.85)] sm:h-16"
          : "h-8 w-auto sm:h-9",
        className,
      ].join(" ")}
      draggable={false}
    />
  );
}

function TextField({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  required = true,
  autoComplete,
  inputClassName = "",
  action,
  ...props
}) {
  return (
    <div className={labelClass}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={name}>{label}</label>
        {action}
      </div>
      <input
        className={`${inputClass} mt-1.5 ${inputClassName}`}
        id={name}
        name={name}
        type={type}
        value={onChange ? (value ?? "") : undefined}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        {...props}
      />
    </div>
  );
}

function PasswordField({
  label,
  name,
  value,
  onChange,
  onBlur,
  placeholder,
  required = true,
  autoComplete,
  minLength,
  error,
  inputRef,
  ...props
}) {
  const [show, setShow] = useState(false);
  const errorId = `${name}-error`;

  return (
    <div className={labelClass}>
      <label htmlFor={name}>{label}</label>

      <span className="relative mt-1.5 block">
        <input
          ref={inputRef}
          className={`${inputClass} pr-12 ${
            error
              ? "border-red-400 focus:border-red-500 focus:ring-red-200"
              : ""
          }`}
          id={name}
          name={name}
          type={show ? "text" : "password"}
          value={onChange ? (value ?? "") : undefined}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          minLength={minLength}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={error ? errorId : undefined}
          {...props}
        />

        <button
          type="button"
          onClick={() => setShow((visible) => !visible)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-400 transition hover:text-slate-700 focus:outline-none focus-visible:text-violet-700"
        >
          {show ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      </span>

      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  children,
  required = true,
}) {
  return (
    <label className={labelClass}>
      {label}
      <span className="relative mt-1.5 block">
        <select
          className={`${inputClass} cursor-pointer appearance-none pr-12`}
          name={name}
          value={value ?? ""}
          onChange={onChange}
          required={required}
        >
          {children}
        </select>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400"
        >
          <ChevronDown size={18} />
        </span>
      </span>
    </label>
  );
}

function SectionTitle({ icon: Icon, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
        <Icon size={19} />
      </span>

      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

function UploadField({ label, file, onChange, required = false }) {
  return (
    <label className="block cursor-pointer">
      <span className={labelClass}>{label}</span>

      <span className="mt-1.5 flex min-h-12 items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-600 transition hover:border-violet-400 hover:bg-violet-50/50">
        <Upload size={17} className="shrink-0 text-violet-600" />

        <span className="min-w-0 flex-1 truncate">
          {file?.name || "Choose PDF, JPG or PNG"}
        </span>

        {file && (
          <CheckCircle2
            size={17}
            className="shrink-0 text-emerald-600"
          />
        )}
      </span>

      <input
        className="sr-only"
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        required={required && !file}
        onChange={(event) => onChange(event.target.files?.[0] || null)}
      />
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSigningIn) return;

    const formData = new FormData(event.currentTarget);
    const identifier = String(formData.get("identifier") || "").trim();
    const password = String(formData.get("password") || "");
    const rememberMe = formData.get("rememberMe") === "on";

    if (!identifier || !password) {
      toast.error("Identifier and password are required.");
      return;
    }

    setIsSigningIn(true);

    try {
      const result = await loginVendor({ identifier, password });
      const token = result?.data?.token || result?.token;
      const vendor = result?.data?.vendor || result?.vendor || null;
      saveVendorSession({ token, vendor }, rememberMe);
      toast.success(result.message || "Login successful.");
      navigate(location.state?.from || "/vendor", { replace: true });
    } catch (error) {
      toast.error(error.message || "Invalid credentials.");
    } finally {
      setIsSigningIn(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <TextField
        label="Email or username"
        name="identifier"
        type="text"
        defaultValue={location.state?.identifier || location.state?.email || ""}
        placeholder="asha+test1@example.com or asha.test1"
        autoComplete="username"
      />

      <label className={labelClass}>
        Password

        <span className="relative mt-1.5 block">
          <input
            className={`${inputClass} pr-12`}
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
          />

          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-400 transition hover:text-slate-700 focus:outline-none focus-visible:text-violet-700"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>

      <div className="flex items-center justify-between gap-4 text-sm">
        <label className="flex cursor-pointer items-center gap-2.5 text-slate-600">
          <input
            name="rememberMe"
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 accent-violet-700"
          />
          Remember me
        </label>

        <Link
          to="/forgot-password"
          className="font-semibold text-violet-700 transition hover:text-violet-900"
        >
          Forgot password?
        </Link>
      </div>

      <button
        type="submit"
        disabled={isSigningIn}
        className={`${primaryButtonClass} w-full py-3.5 shadow-lg shadow-violet-700/20`}
      >
        {isSigningIn ? (
          <>
            <Loader2 size={17} className="animate-spin" />
            Signing in...
          </>
        ) : (
          <>
            Sign in
            <ArrowRight size={17} />
          </>
        )}
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Forgot Password                                                     */
/* ------------------------------------------------------------------ */

function ForgotPassword() {
  const [identifier, setIdentifier] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [responseInfo, setResponseInfo] = useState(null);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      toast.error("Email or username is required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await forgotPasswordVendor({
        identifier: trimmedIdentifier,
      });
      setResponseInfo(result);
      toast.success(
        result.message ||
          "If the account exists, password reset instructions will be provided.",
      );
    } catch (error) {
      toast.error(error.message || "Unable to process forgot password request.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form className="space-y-5" onSubmit={handleSubmit}>
        <TextField
          label="Email or username"
          name="identifier"
          type="text"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="asha+test1@example.com or asha.test1"
          autoComplete="username"
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${primaryButtonClass} w-full py-3.5 shadow-lg shadow-violet-700/20`}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Sending request...
            </>
          ) : (
            <>
              Send reset instructions
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>

      {responseInfo && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-950">
          <p className="font-medium">{responseInfo.message}</p>

          {responseInfo.resetToken && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-semibold">
                Development Reset Token (local testing only):
              </p>
              <p className="break-all font-mono font-semibold text-slate-900">
                {responseInfo.resetToken}
              </p>
              {responseInfo.expiresAt && (
                <p className="text-amber-800">
                  Expires at: {new Date(responseInfo.expiresAt).toLocaleString()}
                </p>
              )}
              <button
                type="button"
                onClick={() =>
                  navigate("/reset-password", {
                    state: { token: responseInfo.resetToken },
                  })
                }
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-violet-800"
              >
                Continue to reset password
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-violet-700 transition hover:text-violet-900"
        >
          <ArrowLeft size={15} />
          Back to sign in
        </Link>

        <Link
          to="/reset-password"
          className="font-medium text-slate-600 transition hover:text-violet-700"
        >
          Have a reset token?
        </Link>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reset Password                                                      */
/* ------------------------------------------------------------------ */

function ResetPassword() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const confirmPasswordRef = useRef(null);

  const initialToken =
    location.state?.token || searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasPasswordMismatch =
    Boolean(confirmPassword) && newPassword !== confirmPassword;
  const confirmError =
    confirmTouched && hasPasswordMismatch ? "Passwords do not match." : "";

  useEffect(() => {
    if (!confirmPasswordRef.current) return;
    confirmPasswordRef.current.setCustomValidity(
      hasPasswordMismatch ? "Passwords do not match." : "",
    );
  }, [hasPasswordMismatch]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    if (!token.trim()) {
      toast.error("Reset token is required.");
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      toast.error("Password must be between 8 and 128 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setConfirmTouched(true);
      toast.error("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await resetPasswordVendor({ token, newPassword });
      toast.success(
        result.message || "Password reset successful. You can now log in.",
      );
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error.message || "Invalid or expired password reset token.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form className="space-y-5" onSubmit={handleSubmit}>
        <TextField
          label="Reset token"
          name="token"
          type="text"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder="Paste your password reset token"
          autoComplete="off"
        />

        <PasswordField
          label="New password"
          name="newPassword"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="8–128 characters"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
        />

        <PasswordField
          inputRef={confirmPasswordRef}
          label="Confirm new password"
          name="confirmPassword"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          onBlur={() => {
            if (confirmPassword) {
              setConfirmTouched(true);
            }
          }}
          placeholder="Re-enter your new password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          error={confirmError}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${primaryButtonClass} w-full py-3.5 shadow-lg shadow-violet-700/20`}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Resetting password...
            </>
          ) : (
            <>
              Reset password
              <Check size={17} />
            </>
          )}
        </button>
      </form>

      <div className="flex items-center justify-between text-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-violet-700 transition hover:text-violet-900"
        >
          <ArrowLeft size={15} />
          Back to sign in
        </Link>

        <Link
          to="/forgot-password"
          className="font-medium text-slate-600 transition hover:text-violet-700"
        >
          Request new token
        </Link>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Registration                                                        */
/* ------------------------------------------------------------------ */

const steps = [
  { title: "Your details", icon: UserRound },
  { title: "Business & documents", icon: FileCheck2 },
  { title: "Payout details", icon: Wallet },
];

function Registration() {
  const navigate = useNavigate();
  const stepRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  const [step, setStep] = useState(0);
  const [vendorType, setVendorType] = useState("agency");
  const [gstRegistered, setGstRegistered] = useState(false);
  const [hasRegistrationProof, setHasRegistrationProof] = useState(false);
  const [files, setFiles] = useState({});
  const [values, setValues] = useState({});
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [registrationResult, setRegistrationResult] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const passwordValue = values.password || "";
  const confirmPasswordValue = values.confirmPassword || "";
  const hasPasswordMismatch =
    Boolean(confirmPasswordValue) && passwordValue !== confirmPasswordValue;
  const confirmError =
    confirmTouched && hasPasswordMismatch ? "Passwords do not match." : "";

  useEffect(() => {
    if (!confirmPasswordRef.current) return;

    confirmPasswordRef.current.setCustomValidity(
      hasPasswordMismatch ? "Passwords do not match." : "",
    );
  }, [step, hasPasswordMismatch]);

  function setValue(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function updateFile(key, file) {
    setFiles((current) => ({
      ...current,
      [key]: file,
    }));
  }

  function validateCurrentStep() {
    const fields = stepRef.current?.querySelectorAll(
      "input[required], select[required]",
    );

    for (const field of fields || []) {
      if (!field.checkValidity()) {
        if (field === confirmPasswordRef.current && hasPasswordMismatch) {
          setConfirmTouched(true);
        }
        field.reportValidity();
        return false;
      }
    }

    return true;
  }

  function nextStep() {
    if (!validateCurrentStep()) return;

    setStep((current) => Math.min(current + 1, 2));
  }

  async function submitRegistration(event) {
    event.preventDefault();
    if (isSaving) return;

    if (!validateCurrentStep()) return;

    if (
      (values.password || "").length < 8 ||
      (values.password || "").length > 128
    ) {
      toast.error("Password must be between 8 and 128 characters.");
      return;
    }

    if (values.password !== values.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setIsSaving(true);

    try {
      const result = await registerVendor({
        name: values.fullName,
        email: values.email,
        username: values.username,
        mobileNumber: values.phone,
        password: values.password,
      });

      setRegistrationResult(result);
      toast.success(result.message || "Vendor registered successfully.");
    } catch (error) {
      toast.error(error.message || "Vendor registration failed.");
    } finally {
      setIsSaving(false);
    }
  }

  if (registrationResult) {
    return (
      <div className="py-8 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 size={34} />
        </span>

        <p className="mt-6 text-sm font-semibold text-violet-700">
          Registration complete
        </p>

        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Your vendor account is created
        </h2>

        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
          {registrationResult.message ||
            "Your account has been registered. Please sign in with your email or username and password."}
        </p>

        <button
          type="button"
          onClick={() =>
            navigate("/login", {
              state: { identifier: values.email },
            })
          }
          className={`${primaryButtonClass} mt-7`}
        >
          Back to sign in
          <ArrowRight size={17} />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submitRegistration} className="w-full">
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-200/60">
        <div className="grid grid-cols-3 gap-2">
          {steps.map(({ title, icon: Icon }, index) => (
            <div key={title} className="min-w-0">
              <div
                className={`mb-2 h-1.5 rounded-full ${
                  index <= step ? "bg-violet-600" : "bg-slate-200"
                }`}
              />

              <div
                className={`flex items-center gap-1.5 text-[11px] font-semibold sm:text-xs ${
                  index === step
                    ? "text-violet-800"
                    : index < step
                      ? "text-emerald-700"
                      : "text-slate-400"
                }`}
              >
                <Icon size={14} className="shrink-0" />
                <span className="truncate">{title}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div ref={stepRef}>
        {step === 0 && (
          <div className="space-y-5">
            <SectionTitle
              icon={UserRound}
              title="Let’s get to know you"
              description="Start with your contact details and location."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Full name"
                name="fullName"
                value={values.fullName}
                onChange={setValue}
                placeholder="Asha Kumar"
                autoComplete="name"
              />

              <TextField
                label="Username (optional)"
                name="username"
                value={values.username}
                onChange={setValue}
                placeholder="asha.test1"
                required={false}
                autoComplete="username"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Email address"
                name="email"
                type="email"
                value={values.email}
                onChange={setValue}
                placeholder="asha+test1@example.com"
                autoComplete="email"
              />

              <TextField
                label="Mobile number (optional)"
                name="phone"
                type="tel"
                value={values.phone}
                onChange={setValue}
                placeholder="+919876543210"
                required={false}
                autoComplete="tel"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <PasswordField
                label="Create password"
                name="password"
                value={values.password}
                onChange={setValue}
                placeholder="8–128 characters"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
              />

              <PasswordField
                inputRef={confirmPasswordRef}
                label="Confirm password"
                name="confirmPassword"
                value={values.confirmPassword}
                onChange={setValue}
                onBlur={() => {
                  if (values.confirmPassword) {
                    setConfirmTouched(true);
                  }
                }}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                error={confirmError}
              />
            </div>

            <SelectField
              label="Vendor type"
              name="vendorType"
              value={vendorType}
              onChange={(event) => setVendorType(event.target.value)}
            >
              <option value="agency">Travel Agency</option>
              <option value="individual">Individual Tour Operator</option>
            </SelectField>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Address"
                name="address"
                value={values.address}
                onChange={setValue}
                placeholder="Street address"
                autoComplete="street-address"
              />

              <TextField
                label="City"
                name="city"
                value={values.city}
                onChange={setValue}
                placeholder="City"
                autoComplete="address-level2"
              />

              <TextField
                label="State"
                name="state"
                value={values.state}
                onChange={setValue}
                placeholder="State"
                autoComplete="address-level1"
              />

              <TextField
                label="PIN code"
                name="pin"
                value={values.pin}
                onChange={setValue}
                placeholder="6-digit PIN code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                autoComplete="postal-code"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <SectionTitle
              icon={Building2}
              title={
                vendorType === "agency" ? "Agency details" : "Operator details"
              }
              description="Tell us about your business and upload applicable documents."
            />

            <TextField
              label={
                vendorType === "agency"
                  ? "Agency name"
                  : "Business / display name"
              }
              name="businessName"
              value={values.businessName}
              onChange={setValue}
              placeholder={
                vendorType === "agency"
                  ? "Your registered agency name"
                  : "Name customers will see"
              }
            />

            <TextField
              label={
                vendorType === "agency"
                  ? "Business PAN (if applicable)"
                  : "Individual PAN"
              }
              name="pan"
              value={values.pan}
              onChange={setValue}
              placeholder="ABCDE1234F"
              required={vendorType === "individual"}
              pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]"
              maxLength={10}
            />

            {/* Agency owner / authorized person Aadhaar */}
            {vendorType === "agency" && (
              <div className="space-y-4">
                <TextField
                  label="Owner / Authorized Person Aadhaar Number *"
                  name="aadhaarNumber"
                  value={values.aadhaarNumber || ""}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      aadhaarNumber: event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 12),
                    }))
                  }
                  placeholder="Enter 12-digit Aadhaar number"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{12}"
                  maxLength={12}
                  autoComplete="off"
                />

                <UploadField
                  label="Upload Aadhaar Card Photo *"
                  file={files.ownerAadhaar}
                  onChange={(file) => updateFile("ownerAadhaar", file)}
                  required
                />
              </div>
            )}

            {/* Agency business registration proof */}
            {vendorType === "agency" && (
              <div className="space-y-3">
                <label className="flex items-center gap-2.5 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasRegistrationProof}
                    onChange={(event) =>
                      setHasRegistrationProof(event.target.checked)
                    }
                    className="accent-violet-700"
                  />
                  Business registration proof is applicable
                </label>

                {hasRegistrationProof && (
                  <UploadField
                    label="Business registration proof"
                    file={files.registration}
                    onChange={(file) => updateFile("registration", file)}
                    required
                  />
                )}
              </div>
            )}

            {/* Individual vendor Aadhaar and additional ID */}
            {vendorType === "individual" && (
              <div className="space-y-4">
                <TextField
                  label="Aadhaar Card Number *"
                  name="aadhaarNumber"
                  value={values.aadhaarNumber || ""}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      aadhaarNumber: event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 12),
                    }))
                  }
                  placeholder="Enter 12-digit Aadhaar number"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{12}"
                  maxLength={12}
                  autoComplete="off"
                />

                <UploadField
                  label="Upload Aadhaar Card Photo *"
                  file={files.identity}
                  onChange={(file) => updateFile("identity", file)}
                  required
                />

                <UploadField
                  label="Additional identity document (optional)"
                  file={files.additionalIdentity}
                  onChange={(file) => updateFile("additionalIdentity", file)}
                />
              </div>
            )}

            {/* GST certificate */}
            <div className="space-y-3">
              <label className="flex items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={gstRegistered}
                  onChange={(event) => setGstRegistered(event.target.checked)}
                  className="accent-violet-700"
                />
                GST registered / GST certificate applicable
              </label>

              {gstRegistered && (
                <UploadField
                  label="GST certificate"
                  file={files.gst}
                  onChange={(file) => updateFile("gst", file)}
                  required
                />
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <SectionTitle
              icon={Wallet}
              title="Where should we send payouts?"
              description="Bank details are sensitive and must be verified before payouts are enabled."
            />

            <TextField
              label="Account holder name"
              name="accountHolder"
              value={values.accountHolder}
              onChange={setValue}
              placeholder="Name as shown on bank account"
              autoComplete="off"
            />

            <TextField
              label="Bank account number"
              name="accountNumber"
              type="password"
              value={values.accountNumber}
              onChange={setValue}
              placeholder="Enter bank account number"
              autoComplete="off"
              inputMode="numeric"
              pattern="[0-9]{9,18}"
              minLength={9}
              maxLength={18}
            />

            <TextField
              label="IFSC code"
              name="ifsc"
              value={values.ifsc}
              onChange={setValue}
              placeholder="e.g. HDFC0001234"
              autoComplete="off"
              pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}"
              maxLength={11}
            />

            <UploadField
              label="Cancelled cheque or bank proof"
              file={files.bankProof}
              onChange={(file) => updateFile("bankProof", file)}
              required
            />

            <div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-600">
              <ShieldCheck
                size={17}
                className="mt-0.5 shrink-0 text-emerald-600"
              />
              Never share bank credentials or OTPs. Account verification
              should be completed through your payment provider’s KYC
              process before payouts are enabled.
            </div>

            <label className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
              <input
                type="checkbox"
                required
                className="mt-1 accent-violet-700"
              />
              I confirm these details are accurate and agree to
              administrator review of my application.
            </label>
          </div>
        )}
      </div>

      <div className="mt-7 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((current) => current - 1)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft size={16} />
            Back
          </button>
        ) : (
          <span className="text-xs text-slate-400">
            Step {step + 1} of {steps.length}
          </span>
        )}

        {step < steps.length - 1 ? (
          <button
            type="button"
            onClick={nextStep}
            className={`${primaryButtonClass} ml-auto`}
          >
            Continue
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={isSaving}
            className={`${primaryButtonClass} ml-auto`}
          >
            {isSaving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Creating account...
              </>
            ) : (
              <>
                Create account
                <Check size={16} />
              </>
            )}
          </button>
        )}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AuthPage() {
  const { pathname } = useLocation();
  const mode =
    pathname === "/register"
      ? "register"
      : pathname === "/forgot-password"
        ? "forgot"
        : pathname === "/reset-password"
          ? "reset"
          : "login";

  const isRegister = mode === "register";

  const pageMeta = {
    login: {
      icon: LockKeyhole,
      title: "Welcome back",
      subtitle: "Sign in to your vendor portal to manage your travel business.",
    },
    register: {
      icon: FileCheck2,
      title: "Create your account",
      subtitle: "A few details are all it takes to get started.",
    },
    forgot: {
      icon: MailCheck,
      title: "Forgot password?",
      subtitle:
        "Enter your registered email or username to receive password reset instructions.",
    },
    reset: {
      icon: KeyRound,
      title: "Reset your password",
      subtitle:
        "Enter your reset token and choose a new password for your vendor account.",
    },
  }[mode];

  const HeaderIcon = pageMeta.icon;

  return (
    <main className="min-h-dvh bg-[#f3f4f6] lg:grid lg:grid-cols-[minmax(0,0.92fr)_minmax(540px,1.08fr)]">
      {/* ---------- Brand panel (desktop only) ---------- */}
      <aside className="relative hidden overflow-hidden bg-slate-950 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:gap-8 lg:self-start lg:px-10 lg:py-8 xl:px-14 xl:py-10">
        {/* Background photo */}
        <img
          src={travelImage}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover scale-[1.08]"
        />

        {/* Lighter tint at top, dark at bottom so text stays readable */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-slate-950/25 to-slate-950/90" />
        <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-slate-950/30 to-transparent" />

        {/* Logo: transparent background, white glow keeps it visible */}
        <div className="relative z-10">
          <Link
            to="/login"
            aria-label="Safar2You home"
            className="inline-block"
          >
            <BrandLogo variant="card" />
          </Link>
        </div>

        <div className="relative z-10 shrink-0">
          <div className="max-w-lg">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-violet-100 ring-1 ring-white/20 backdrop-blur">
              <MapPin size={13} />
              Your journeys, growing
            </p>

            <h1 className="text-4xl font-bold leading-[1.15] tracking-tight drop-shadow-sm xl:text-5xl">
              Make every trip a story worth sharing.
            </h1>

            <p className="mt-4 max-w-md text-base leading-7 text-slate-200">
              Manage your travel business, welcome more explorers, and
              grow with Safar2You.
            </p>
          </div>

          <ul className="mt-7 space-y-3.5 border-t border-white/20 pt-6">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-violet-100 ring-1 ring-white/20 backdrop-blur">
                  <Icon size={17} />
                </span>

                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-sm leading-5 text-slate-300">
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* ---------- Form panel ---------- */}
      <section className="flex min-h-dvh flex-col bg-[#f3f4f6] px-5 py-6 sm:px-8 lg:px-10 xl:px-16">
        <header className="flex items-center justify-between lg:justify-end">
          <Link
            to="/login"
            aria-label="Safar2You home"
            className="lg:hidden"
          >
            <BrandLogo variant="plain" />
          </Link>

          <p className="text-sm text-slate-500">
            {isRegister ? "Already a partner?" : "New to Safar2You?"}{" "}
            <Link
              to={isRegister ? "/login" : "/register"}
              className="font-semibold text-violet-700 transition hover:text-violet-900"
            >
              {isRegister ? "Sign in" : "Join as a vendor"}
            </Link>
          </p>
        </header>

        <div
          className={`mx-auto flex w-full flex-1 flex-col justify-center ${
            isRegister ? "max-w-[760px] py-10" : "max-w-md py-12"
          }`}
        >
          <div className="mb-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 ring-1 ring-violet-200/60 shadow-sm shadow-violet-200/40">
              <HeaderIcon size={22} />
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900 lg:text-[2.6rem]">
              {pageMeta.title}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {pageMeta.subtitle}
            </p>
          </div>

          {mode === "register" ? (
            <Registration />
          ) : mode === "forgot" ? (
            <ForgotPassword />
          ) : mode === "reset" ? (
            <ResetPassword />
          ) : (
            <>
              <Login />

              <div className="my-7 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                New to Safar2You?
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <Link
                to="/register"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 focus:outline-none focus:ring-4 focus:ring-violet-600/15"
              >
                Create a vendor account
              </Link>

              <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                <ShieldCheck size={15} className="text-emerald-600" />
                Your account details are kept secure
              </div>
            </>
          )}
        </div>

        <footer className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Safar2You</span>

          <span className="hidden items-center gap-1 sm:flex">
            <MapPin size={13} />
            Made for travel partners
          </span>

          {SHOW_PREVIEW_LINK ? (
            <Link
              to="/vendor"
              className="font-medium text-slate-500 hover:text-violet-700"
            >
              Preview dashboard
            </Link>
          ) : (
            <span className="hidden sm:inline">Vendor Portal</span>
          )}
        </footer>
      </section>
    </main>
  );
}