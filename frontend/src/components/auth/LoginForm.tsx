"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import {
  accountApi,
  getSession,
  loginWithPassword,
  registerWithPassword,
  validateStoredSession,
} from "@/lib/auth";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { useBrand } from "@/components/branding/BrandProvider";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function getNextPath(path: string | null) {
  if (!path || !path.startsWith("/") || path.startsWith("//")) {
    return "/dashboard/agents";
  }
  return path === "/dashboard" ? "/dashboard/agents" : path;
}

export function LoginForm() {
  const brand = useBrand();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getNextPath(searchParams.get("next"));
  const adminLogin = nextPath === "/admin" || nextPath.startsWith("/admin/");

  const [mode, setMode] = useState<"login" | "register" | "forgot">(
    !adminLogin && searchParams.get("mode") === "register" && brand.authentication.registrationMode === "open"
      ? "register"
      : "login",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [business, setBusiness] = useState({ companyName: "", phone: "", country: "India", address: "", postalCode: "", state: "", gstin: "" });
  const [referralCode, setReferralCode] = useState("");
  const [showReferral, setShowReferral] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [error, setError] = useState("");
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const [developmentResetUrl, setDevelopmentResetUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    router.prefetch(nextPath);
    let cancelled = false;

    void (async () => {
      if (!getSession()) return;
      const session = await validateStoredSession();
      if (!cancelled && session) router.replace(session.organization?.businessDetailsRequired ? `/signup/business?next=${encodeURIComponent(nextPath)}` : nextPath);
    })();

    return () => {
      cancelled = true;
    };
  }, [nextPath, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNeedsEmailVerification(false);
    setRecoveryNotice("");
    setDevelopmentResetUrl("");

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (mode === "register" && normalizedName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    if (!emailPattern.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    if (mode !== "forgot" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (mode === "register") {
      if (!/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) { setError("Use an uppercase letter, a number, and a symbol in your password."); return; }
      if (password !== confirmPassword) { setError("Passwords do not match."); return; }
      if (!business.companyName.trim() || !business.phone.trim() || !business.country.trim() || !business.address.trim() || !business.postalCode.trim() || !business.state.trim()) {
        setError("Complete your business and billing details."); return;
      }
      if (!acceptedTerms) { setError("Agree to the Terms of Service and Privacy Policy to continue."); return; }
    }

    setIsSubmitting(true);

    try {
      if (mode === "forgot") {
        const result = await accountApi.forgotPassword(normalizedEmail);
        setRecoveryNotice("If an account exists for this email, password reset instructions have been sent.");
        setDevelopmentResetUrl(result.resetUrl ?? "");
        setIsSubmitting(false);
        return;
      }

      if (mode === "register") {
        await registerWithPassword(normalizedName, normalizedEmail, password, business, referralCode, acceptedTerms);
      } else {
        await loginWithPassword(normalizedEmail, password, twoFactorCode.replace(/\s+/g, ""));
      }

      const session = await validateStoredSession();
      if (!session) {
        setError("Signed in, but the session could not be verified. Please refresh and try again.");
        setIsSubmitting(false);
        return;
      }

      if (nextPath === "/dashboard" || nextPath === "/dashboard/agents") {
        void import("@/lib/voice")
          .then(({ voiceApi }) => voiceApi.agentSummaries())
          .catch(() => undefined);
      }
      router.push(session.organization?.businessDetailsRequired ? `/signup/business?next=${encodeURIComponent(nextPath)}` : nextPath);
    } catch (authError) {
      const message = authError instanceof Error
        ? authError.message
        : "Could not authenticate. Try again.";
      setError(message);
      if (message.includes("Two-factor code required")) setNeedsTwoFactor(true);
      if (message.includes("Verify your email")) setNeedsEmailVerification(true);
      setIsSubmitting(false);
    }
  }

  async function handleResendVerification() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    setResendingVerification(true);
    setRecoveryNotice("");
    setDevelopmentResetUrl("");
    try {
      const result = await accountApi.resendVerificationByEmail(normalizedEmail);
      setError("");
      setNeedsEmailVerification(false);
      setRecoveryNotice("If an unverified account exists for this email, a verification link has been sent.");
      setDevelopmentResetUrl(result.verificationUrl ?? "");
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Could not resend verification email.");
    } finally {
      setResendingVerification(false);
    }
  }

  return (
    <form
      className={`login-auth-form relative z-[1] grid w-full max-w-[420px] gap-4 text-[#0f172a] ${mode === "register" ? "is-register" : ""}`}
      onSubmit={handleSubmit}
    >
      <div className="auth-heading mb-2 grid gap-2 text-left">
        <div className="mb-2 grid size-10 place-items-center rounded-xl bg-black text-white shadow-xs" aria-hidden="true">
          <span className="flex h-5 items-center gap-[3px]">
            {[10, 20, 14, 8, 16].map((height) => (
              <span className="w-[2.5px] rounded-full bg-white" key={height} style={{ height }} />
            ))}
          </span>
        </div>
        <h1 className="m-0 text-[1.75rem] font-bold leading-tight tracking-[-0.035em] text-[#0f172a] sm:text-[1.9rem]">
          {mode === "login" ? adminLogin ? "Admin sign in" : "Welcome back" : mode === "register" ? "Create your account" : "Reset your password"}
        </h1>
        <p className="auth-description m-0 text-sm leading-6 text-slate-500">
          {mode === "login"
            ? adminLogin ? "Use your account password and authenticator code to open the admin panel." : `Sign in to continue to ${brand.productName}.`
            : mode === "register"
              ? "Start building your first AI voice agent today."
              : "Enter your email and we'll send you a secure reset link."}
        </p>
      </div>

      {mode === "register" ? (
        <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700">
          <span>Full name *</span>
          <span className="relative block">
            <svg aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.7" /><path d="M4.5 21a7.5 7.5 0 0115 0" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /></svg>
            <input
              className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pl-10 text-[13px] font-medium text-[#0f172a] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0f172a] focus:ring-4 focus:ring-slate-900/5"
              autoComplete="name"
              onChange={(event) => setName(event.target.value)}
              placeholder="Your full name"
              type="text"
              value={name}
            />
          </span>
        </label>
      ) : null}

      <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700">
        <span>{mode === "register" ? "Work email *" : "Email address"}</span>
        <span className="relative block">
          <svg aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24"><rect height="15" rx="2.5" stroke="currentColor" strokeWidth="1.7" width="19" x="2.5" y="4.5" /><path d="M4 7l8 6 8-6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /></svg>
          <input
            className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pl-10 text-[13px] font-medium text-[#0f172a] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0f172a] focus:ring-4 focus:ring-slate-900/5"
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.com"
            type="email"
            value={email}
          />
        </span>
      </label>

      {mode !== "forgot" ? <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700">
        <span>Password</span>
        <span className="relative block">
          <svg aria-hidden="true" className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24"><rect height="12" rx="2.5" stroke="currentColor" strokeWidth="1.7" width="17" x="3.5" y="9" /><path d="M7.5 9V6.5a4.5 4.5 0 019 0V9" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /></svg>
          <input
            className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-10 pr-11 text-[13px] font-medium text-[#0f172a] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0f172a] focus:ring-4 focus:ring-slate-900/5"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            type={showPassword ? "text" : "password"}
            value={password}
          />
          <button
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center border-0 bg-transparent text-slate-400 transition hover:text-slate-700"
            onClick={() => setShowPassword((current) => !current)}
            type="button"
          >
            <svg aria-hidden="true" className="size-[17px]" fill="none" viewBox="0 0 24 24"><path d="M3 12c0-2.2 3.5-8 9-8s9 5.8 9 8-3.5 8-9 8-9-5.8-9-8z" stroke="currentColor" strokeWidth="1.7" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />{showPassword ? <path d="M4 4l16 16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /> : null}</svg>
          </button>
        </span>
      </label> : null}

      {mode === "register" ? <div className="-mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-500" aria-live="polite">{[
        [password.length >= 8, "8+ characters"],
        [/[A-Z]/.test(password), "One uppercase"],
        [/[0-9]/.test(password), "One number"],
        [/[^A-Za-z0-9]/.test(password), "One symbol"],
      ].map(([met, label]) => <span className={met ? "font-semibold text-slate-900" : ""} key={String(label)}>{met ? "✓" : "○"} {label}</span>)}</div> : null}

      {mode === "register" ? <>
        <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700"><span>Confirm password *</span><input className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm" autoComplete="new-password" onChange={(event) => setConfirmPassword(event.target.value)} required type="password" value={confirmPassword} /></label>
        <div className="border-t border-slate-200 pt-5"><h2 className="text-lg font-bold text-slate-900">Tell us about your business</h2><p className="mt-1 text-xs text-slate-500">These details appear on your account and future invoices.</p></div>
        {([
          ["companyName", "Company name", "organization", true],
          ["phone", "Phone number", "tel", true],
          ["address", "Billing address", "street-address", true],
          ["state", "State / Province", "address-level1", true],
          ["postalCode", "Postal code", "postal-code", true],
          ["gstin", "GSTIN (optional, India)", "off", false],
        ] as const).map(([key, label, autoComplete, required]) => <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700" key={key}><span>{label}{required ? " *" : ""}</span><input className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm" autoComplete={autoComplete} maxLength={key === "address" ? 500 : key === "companyName" ? 100 : key === "phone" ? 30 : key === "postalCode" ? 20 : key === "gstin" ? 15 : 100} onChange={(event) => setBusiness((current) => ({ ...current, [key]: event.target.value }))} required={required} type={key === "phone" ? "tel" : "text"} value={business[key]} /></label>)}
        <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700"><span>Country *</span><input className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm" autoComplete="country-name" list="signup-countries" maxLength={80} onChange={(event) => setBusiness((current) => ({ ...current, country: event.target.value }))} required value={business.country} /><datalist id="signup-countries"><option value="India" /><option value="United States" /><option value="United Kingdom" /><option value="United Arab Emirates" /></datalist></label>
        {showReferral ? <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700"><span>Referral code (optional)</span><input className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm" maxLength={40} onChange={(event) => setReferralCode(event.target.value)} value={referralCode} /></label> : <button className="w-fit border-0 bg-transparent p-0 text-xs font-medium text-slate-600 hover:text-slate-900" onClick={() => setShowReferral(true)} type="button">+ Have a referral code?</button>}
        <label className="flex items-start gap-2 text-xs text-slate-600"><input checked={acceptedTerms} className="mt-0.5 size-4 accent-[#0f172a]" onChange={(event) => setAcceptedTerms(event.target.checked)} type="checkbox" /><span>I agree to the <a className="text-[#0f172a] font-semibold underline" href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a> and <a className="text-[#0f172a] font-semibold underline" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span></label>
      </> : null}

      {mode === "login" && (needsTwoFactor || adminLogin) ? (
        <label className="auth-field grid gap-1.5 text-xs font-semibold text-slate-700">
          <span>Authenticator code</span>
          <input
            className="auth-input min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-[#0f172a] outline-none transition placeholder:text-slate-400 focus:border-[#0f172a] focus:ring-4 focus:ring-slate-900/5"
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            required={adminLogin}
            onChange={(event) => setTwoFactorCode(event.target.value)}
            placeholder="6-digit code"
            value={twoFactorCode}
          />
        </label>
      ) : null}

      {error ? (
        <div className="grid gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-700">
          <p className="m-0">{error}</p>
          {mode === "login" && needsEmailVerification ? (
            <button
              className="w-fit border-0 bg-transparent p-0 text-left font-bold text-rose-900 underline underline-offset-2 hover:text-black disabled:opacity-60"
              disabled={resendingVerification}
              onClick={() => void handleResendVerification()}
              type="button"
            >
              {resendingVerification ? "Sending verification email..." : "Resend verification email"}
            </button>
          ) : null}
        </div>
      ) : null}

      {recoveryNotice ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-800">
          <p className="m-0">{recoveryNotice}</p>
          {developmentResetUrl ? <a className="mt-2 block break-all font-bold text-[#0f172a] underline underline-offset-2 hover:text-black" href={developmentResetUrl}>Open development link</a> : null}
        </div>
      ) : null}

      {mode === "login" ? (
        <div className="flex items-center justify-between gap-4 text-xs font-medium">
          <label className="flex cursor-pointer items-center gap-2 text-slate-600 hover:text-slate-800">
            <input className="size-4 rounded border-slate-300 accent-[#0f172a]" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} type="checkbox" />
            Remember me
          </label>
          <button
            className="border-0 bg-transparent p-0 font-semibold text-slate-600 transition hover:text-slate-900"
            onClick={() => {
              setError("");
              setNeedsEmailVerification(false);
              setRecoveryNotice("");
              setMode("forgot");
            }}
            type="button"
          >
            Forgot password?
          </button>
        </div>
      ) : null}

      <button
        className="auth-submit inline-flex min-h-12 items-center justify-center rounded-xl border-0 bg-[#0f172a] text-sm font-bold text-white shadow-md transition-all hover:bg-black active:translate-y-px disabled:cursor-wait disabled:opacity-70"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting
          ? mode === "forgot" ? "Sending..." : "Opening..."
          : mode === "login"
            ? "Sign in"
            : mode === "register"
              ? "Create account"
              : recoveryNotice ? "Send again" : "Send reset link"}
      </button>

      {mode !== "forgot" && !adminLogin && brand.authentication.googleSignIn ? (
        <GoogleSignInButton
          disabled={isSubmitting}
          nextPath={nextPath}
          onError={setError}
        />
      ) : null}

      {mode === "forgot" || (!adminLogin && brand.authentication.registrationMode === "open") ? (
        <button
          className="inline-flex min-h-9 items-center justify-center border-0 bg-transparent text-xs font-medium text-slate-500 transition hover:text-slate-700 disabled:cursor-wait disabled:opacity-70"
          disabled={isSubmitting}
          onClick={() => {
            setError("");
            setNeedsEmailVerification(false);
            setRecoveryNotice("");
            setDevelopmentResetUrl("");
            setMode((current) => (current === "login" ? "register" : "login"));
          }}
          type="button"
        >
          {mode === "login" ? (
            <span>Don&apos;t have an account? <strong className="ml-1 font-bold text-black hover:underline">Sign up</strong></span>
          ) : mode === "register" ? (
            <span>Already have an account? <strong className="ml-1 font-bold text-black hover:underline">Sign in</strong></span>
          ) : (
            <span>Remembered your password? <strong className="ml-1 font-bold text-black hover:underline">Back to sign in</strong></span>
          )}
        </button>
      ) : (
        <p className="m-0 text-center text-xs text-slate-500">
          Need access? Contact <a className="font-semibold text-black hover:underline" href={`mailto:${brand.support.email}`}>{brand.support.email || "your account administrator"}</a>.
        </p>
      )}
      {brand.poweredBy.visible ? <p className="m-0 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">{brand.poweredBy.text}</p> : null}
    </form>
  );
}

export default LoginForm;
