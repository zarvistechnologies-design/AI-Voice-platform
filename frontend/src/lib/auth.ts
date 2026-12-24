import { API_URL } from "@/lib/apiBase";
import type { BrandConfig } from "@/lib/brand";

export type OrganizationProductProfile = {
  onboardingCompleted?: boolean;
  selectedModule?: "voice" | "whatsapp" | "both";
  voiceBillingMode?: "per_minute" | "call_plan";
  voicePlanKey?: string;
  whatsappPlanKey?: string;
  planStatus?: "none" | "pending_payment" | "active" | "past_due" | "cancelled" | "expired";
  planStartedAt?: string;
  planExpiresAt?: string;
  bundleDiscountApplied?: boolean;
  bundleDiscountPercent?: number;
  freeNumbersQuota?: number;
  freeNumbersClaimed?: number;
  overrides?: {
    customDiscountPercent?: number | null;
    customMonthlyCallLimit?: number | null;
    customFreeNumbers?: number | null;
    customVoicePlanPriceInr?: number | null;
    customWhatsappPlanPriceInr?: number | null;
    notes?: string;
  };
  vobizSubAccount?: {
    subAccountAuthId?: string;
    subAccountName?: string;
    subAccountEmail?: string;
    kycMode?: string;
    businessType?: string;
    kycStatus?: string;
    kycCallsBlocked?: boolean;
  };
};

export type AuthSession = {
  id: string;
  email: string;
  name: string;
  signedInAt: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  platformRole: "user" | "support" | "admin_team" | "super_admin";
  adminPermissions?: string[];
  adminTeamName?: string;
  adminTeamActive?: boolean;
  token?: string;
  organization?: {
    id: string;
    name: string;
    slug: string;
    role: string;
    whiteLabelAccountId?: string;
    whiteLabelBrandId?: string;
    whiteLabelOwnerAccountId?: string;
    whiteLabelFeatures?: Record<string, boolean>;
    whiteLabelPlanName?: string;
    lifecycleStatus?: "active" | "suspended" | "archived";
    businessDetailsRequired?: boolean;
    productProfile?: OrganizationProductProfile;
    brand?: BrandConfig;
  };
  whiteLabel?: {
    accountId: string;
    brandId: string;
    hostname: string;
    allowGoogleSignIn: boolean;
    requireEmailVerification: boolean;
    brand?: BrandConfig;
  };
};

type AuthResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    platformRole?: "user" | "support" | "admin_team" | "super_admin";
    adminPermissions?: string[];
    adminTeamName?: string;
    adminTeamActive?: boolean;
    createdAt: string;
  };
  organization?: {
    id: string;
    name: string;
    slug: string;
    role: string;
    whiteLabelAccountId?: string;
    whiteLabelBrandId?: string;
    whiteLabelOwnerAccountId?: string;
    whiteLabelFeatures?: Record<string, boolean>;
    whiteLabelPlanName?: string;
    lifecycleStatus?: "active" | "suspended" | "archived";
    businessDetailsRequired?: boolean;
    productProfile?: OrganizationProductProfile;
    brand?: BrandConfig;
  };
  whiteLabel?: AuthSession["whiteLabel"];
  brand?: BrandConfig;
  token?: string;
};

const SESSION_KEY = "ai_voice_platform_session";
const SESSION_EVENT = "ai-voice-platform-session";
const SESSION_VALIDATION_TTL_MS = 2 * 60_000;

let cachedRawSession: string | null = null;
let cachedSession: AuthSession | null = null;
let validatedSessionKey = "";
let validatedSessionAt = 0;
let sessionValidationPromise: Promise<AuthSession | null> | null = null;
let sessionValidationPromiseKey = "";

function validationKey(session: AuthSession) {
  return `${session.id}:${session.organization?.id ?? ""}:${session.token ?? "cookie"}`;
}

function resetSessionValidation() {
  validatedSessionKey = "";
  validatedSessionAt = 0;
  sessionValidationPromise = null;
  sessionValidationPromiseKey = "";
}

function notifySessionChange() {
  window.dispatchEvent(new Event(SESSION_EVENT));
}

function createSession(authResponse: AuthResponse): AuthSession {
  const brand = authResponse.brand ?? authResponse.organization?.brand;
  return {
    id: authResponse.user.id,
    email: authResponse.user.email,
    name: authResponse.user.name,
    signedInAt: new Date().toISOString(),
    emailVerified: authResponse.user.emailVerified,
    twoFactorEnabled: authResponse.user.twoFactorEnabled,
    platformRole: authResponse.user.platformRole ?? "user",
    adminPermissions: authResponse.user.adminPermissions,
    adminTeamName: authResponse.user.adminTeamName,
    adminTeamActive: authResponse.user.adminTeamActive,
    token: authResponse.token,
    organization: authResponse.organization
      ? {
          ...authResponse.organization,
          ...(brand ? { brand } : {}),
        }
      : undefined,
    whiteLabel: authResponse.whiteLabel
      ? {
          ...authResponse.whiteLabel,
          ...(brand ? { brand } : {}),
        }
      : undefined,
  };
}

function authServerUnavailableError() {
  return new Error("Could not reach the backend API. Make sure the backend is running on http://localhost:5000.");
}

function withRequestTimeout(signal?: AbortSignal | null, timeoutMs = 15_000) {
  if (signal) return signal;
  return typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
    ? AbortSignal.timeout(timeoutMs)
    : undefined;
}

class AuthRequestError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AuthRequestError";
    this.status = status;
  }
}

async function requestAuth(path: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: withRequestTimeout(init.signal),
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
  } catch {
    throw authServerUnavailableError();
  }

  const data = (await response.json().catch(() => null)) as
    | (AuthResponse & { message?: string })
    | null;

  if (!response.ok) {
    throw new AuthRequestError(data?.message ?? "Authentication failed.", response.status);
  }

  if (!data?.user) {
    throw new Error("Invalid response from authentication server.");
  }

  return createSession(data);
}

function saveSession(session: AuthSession) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  cachedRawSession = null;
  resetSessionValidation();
  notifySessionChange();
  // Login/register/refresh responses have just issued or verified this exact
  // session. Avoid an immediate duplicate /auth/me request on navigation.
  validatedSessionKey = validationKey(session);
  validatedSessionAt = Date.now();
}

export function completeAuthSession(authResponse: AuthResponse) {
  const session = createSession(authResponse);
  saveSession(session);
  return session;
}

export async function loginWithPassword(email: string, password: string, twoFactorCode = "") {
  const session = await requestAuth("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, twoFactorCode }),
  });

  saveSession(session);
  return session;
}

export async function loginWithGoogle(credential: string) {
  const session = await requestAuth("/api/auth/google", {
    method: "POST",
    body: JSON.stringify({ credential }),
  });

  saveSession(session);
  return session;
}

export async function registerWithPassword(
  name: string,
  email: string,
  password: string,
  business?: { companyName: string; phone: string; country: string; address: string; postalCode: string; state: string; gstin: string },
  referralCode?: string,
  termsAccepted?: boolean,
) {
  const session = await requestAuth("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password, business, referralCode, termsAccepted }),
  });

  saveSession(session);
  return session;
}

export function getSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawSession = window.localStorage.getItem(SESSION_KEY);

  if (rawSession === cachedRawSession) {
    return cachedSession;
  }

  cachedRawSession = rawSession;

  if (!rawSession) {
    cachedSession = null;
    return null;
  }

  try {
    const parsed = JSON.parse(rawSession) as AuthSession & { token?: string };
    cachedSession = {
      id: parsed.id,
      email: parsed.email,
      name: parsed.name,
      signedInAt: parsed.signedInAt,
      emailVerified: parsed.emailVerified ?? false,
      twoFactorEnabled: parsed.twoFactorEnabled ?? false,
      platformRole: parsed.platformRole ?? "user",
      adminPermissions: parsed.adminPermissions,
      adminTeamName: parsed.adminTeamName,
      adminTeamActive: parsed.adminTeamActive,
      token: parsed.token,
      organization: parsed.organization,
      whiteLabel: parsed.whiteLabel,
    };
    return cachedSession;
  } catch {
    window.localStorage.removeItem(SESSION_KEY);
    cachedRawSession = null;
    cachedSession = null;
    return null;
  }
}

export function getServerSession(): AuthSession | null {
  return null;
}

export function getAuthHeaders(): Record<string, string> {
  const session = getSession();
  return session?.token ? { Authorization: `Bearer ${session.token}` } : {};
}

async function validateSessionWithServer(session: AuthSession) {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/auth/me`, {
      signal: withRequestTimeout(undefined),
      credentials: "include",
      headers: getAuthHeaders(),
    });
  } catch {
    return null;
  }

  if (!response.ok) {
    if (response.status !== 401 && response.status !== 403) {
      // Preserve local session on transient 429/5xx responses rather than signing out.
      return session;
    }
    try {
      const refreshed = await requestAuth("/api/auth/refresh", { method: "POST" });
      saveSession(refreshed);
      return refreshed;
    } catch (error) {
      if (error instanceof AuthRequestError && (error.status === 401 || error.status === 403)) {
        clearSession();
        return null;
      }
      return session;
    }
  }

  const data = (await response.json()) as {
    user?: {
      id: string;
      name: string;
      email: string;
      emailVerified: boolean;
      twoFactorEnabled: boolean;
      platformRole?: "user" | "support" | "admin_team" | "super_admin";
      adminPermissions?: string[];
      adminTeamName?: string;
      adminTeamActive?: boolean;
      createdAt: string;
    };
    organization?: AuthSession["organization"];
    whiteLabel?: AuthSession["whiteLabel"];
    brand?: BrandConfig;
  };

  if (!data.user) {
    clearSession();
    return null;
  }

  const incomingBrand = data.brand ?? data.organization?.brand;
  const currentBrand = session.organization?.brand;

  if (
    session.id === data.user.id &&
    session.name === data.user.name &&
    session.email === data.user.email
    && session.emailVerified === data.user.emailVerified
    && session.twoFactorEnabled === data.user.twoFactorEnabled
    && session.platformRole === (data.user.platformRole ?? "user")
    && JSON.stringify(session.adminPermissions ?? []) === JSON.stringify(data.user.adminPermissions ?? [])
    && (session.adminTeamName ?? "") === (data.user.adminTeamName ?? "")
    && (session.adminTeamActive ?? true) === (data.user.adminTeamActive ?? true)
    && session.organization?.id === data.organization?.id
    && session.organization?.name === data.organization?.name
    && session.organization?.slug === data.organization?.slug
    && session.organization?.role === data.organization?.role
    && session.organization?.whiteLabelAccountId === data.organization?.whiteLabelAccountId
    && session.organization?.whiteLabelBrandId === data.organization?.whiteLabelBrandId
    && session.organization?.whiteLabelOwnerAccountId === data.organization?.whiteLabelOwnerAccountId
    && JSON.stringify(session.organization?.whiteLabelFeatures ?? null) === JSON.stringify(data.organization?.whiteLabelFeatures ?? null)
    && session.organization?.whiteLabelPlanName === data.organization?.whiteLabelPlanName
    && session.organization?.lifecycleStatus === data.organization?.lifecycleStatus
    && session.organization?.businessDetailsRequired === data.organization?.businessDetailsRequired
    && session.whiteLabel?.accountId === data.whiteLabel?.accountId
    && session.whiteLabel?.brandId === data.whiteLabel?.brandId
    && session.whiteLabel?.hostname === data.whiteLabel?.hostname
    && currentBrand?.logoUrl === incomingBrand?.logoUrl
    && currentBrand?.productName === incomingBrand?.productName
  ) {
    return session;
  }

  const brand = incomingBrand ?? currentBrand;
  const updatedSession = {
    ...session,
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    emailVerified: data.user.emailVerified,
    twoFactorEnabled: data.user.twoFactorEnabled,
    platformRole: data.user.platformRole ?? "user",
    adminPermissions: data.user.adminPermissions,
    adminTeamName: data.user.adminTeamName,
    adminTeamActive: data.user.adminTeamActive,
    organization: data.organization
      ? {
          ...data.organization,
          ...(brand ? { brand } : {}),
        }
      : session.organization,
    whiteLabel: data.whiteLabel
      ? {
          ...data.whiteLabel,
          ...(brand ? { brand } : {}),
        }
      : session.whiteLabel,
  };

  saveSession(updatedSession);
  return updatedSession;
}

export function validateStoredSession(options: { force?: boolean } = {}) {
  const session = getSession();
  if (!session) return Promise.resolve(null);

  const key = validationKey(session);
  if (
    !options.force
    && key === validatedSessionKey
    && Date.now() - validatedSessionAt < SESSION_VALIDATION_TTL_MS
  ) {
    return Promise.resolve(session);
  }
  if (!options.force && sessionValidationPromise && sessionValidationPromiseKey === key) {
    return sessionValidationPromise;
  }

  sessionValidationPromiseKey = key;
  sessionValidationPromise = validateSessionWithServer(session)
    .then((validated) => {
      if (validated) {
        validatedSessionKey = validationKey(validated);
        validatedSessionAt = Date.now();
      }
      return validated;
    })
    .finally(() => {
      if (sessionValidationPromiseKey === key) {
        sessionValidationPromise = null;
        sessionValidationPromiseKey = "";
      }
    });
  return sessionValidationPromise;
}

export function subscribeToSession(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  function handleStorage(event: StorageEvent) {
    if (event.key === SESSION_KEY) {
      cachedRawSession = null;
      resetSessionValidation();
      onStoreChange();
    }
  }

  function handleSessionEvent() {
    cachedRawSession = null;
    resetSessionValidation();
    onStoreChange();
  }

  window.addEventListener("storage", handleStorage);
  window.addEventListener(SESSION_EVENT, handleSessionEvent);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(SESSION_EVENT, handleSessionEvent);
  };
}

export function clearSession() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(SESSION_KEY);
  cachedRawSession = null;
  cachedSession = null;
  resetSessionValidation();
  notifySessionChange();
}

export async function logoutSession() {
  try {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders(),
    });
  } finally {
    clearSession();
  }
}

export async function refreshStoredSession() {
  const session = await requestAuth("/api/auth/refresh", { method: "POST" });
  saveSession(session);
  return session;
}

async function accountRequest<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${API_URL}/api/auth${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...getAuthHeaders(), ...init.headers },
  });
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok) throw new Error(data?.message ?? "Account request failed.");
  return (data ?? {}) as T;
}

export const accountApi = {
  forgotPassword: (email: string) =>
    accountRequest<{ sent: boolean; resetUrl?: string }>("/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token: string, password: string) =>
    accountRequest<Record<string, never>>("/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  verifyEmail: (token: string) =>
    accountRequest<Record<string, never>>("/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
  resendVerification: () => accountRequest<{ sent: boolean; verificationUrl?: string }>("/resend-verification", { method: "POST" }),
  resendVerificationByEmail: (email: string) =>
    accountRequest<{ sent: boolean; verificationUrl?: string }>("/resend-verification-email", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  refresh: refreshStoredSession,
  changePassword: (currentPassword: string, password: string) =>
    accountRequest<Record<string, never>>("/change-password", { method: "POST", body: JSON.stringify({ currentPassword, password }) }),
  sessions: () => accountRequest<{ sessions: { _id: string; device: string; ip: string; lastSeenAt: string; expiresAt: string; current: boolean }[] }>("/sessions"),
  revokeSession: (id: string) => accountRequest<Record<string, never>>(`/sessions/${id}`, { method: "DELETE" }),
  setupTwoFactor: () => accountRequest<{ secret: string; otpauthUrl: string }>("/2fa/setup", { method: "POST" }),
  verifyTwoFactor: (code: string) => accountRequest<Record<string, never>>("/2fa/verify", { method: "POST", body: JSON.stringify({ code }) }),
  disableTwoFactor: (code: string) => accountRequest<Record<string, never>>("/2fa/disable", { method: "POST", body: JSON.stringify({ code }) }),
};
