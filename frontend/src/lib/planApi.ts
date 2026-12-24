import { API_URL } from "@/lib/apiBase";
import { getSession, validateStoredSession } from "@/lib/auth";
import type { RazorpayCheckoutPayload } from "@/lib/razorpayCheckout";

export type SelectedModule = "voice" | "whatsapp" | "both";
export type VoiceBillingMode = "per_minute" | "call_plan";

export type VoicePlanItem = {
  key: string;
  name: string;
  description: string;
  monthlyCallsLimit: number;
  monthlyPriceInr: number;
  freeNumbersIncluded: number;
  unlimitedMessaging: boolean;
  badge: string;
  enabled: boolean;
};

export type WhatsAppPlanItem = {
  key: string;
  name: string;
  description: string;
  monthlyPriceInr: number;
  teamSeats: number;
  broadcastEnabled: boolean;
  broadcastRateInr: number;
  razorpayIntegration: boolean;
  scheduleCampaigns: boolean;
  failedMessageRetry: boolean;
  features: string[];
  badge: string;
  enabled: boolean;
};

export type PlanCatalog = {
  gstRatePercent: number;
  bundleDiscountPercent: number;
  extraPhoneNumberMonthlyInr: number;
  voicePlans: VoicePlanItem[];
  whatsappPlans: WhatsAppPlanItem[];
};

export type PlanQuote = {
  voicePlan: { key: string; name: string; baseInr: number; monthlyCallsLimit: number } | null;
  whatsappPlan: { key: string; name: string; baseInr: number; teamSeats: number } | null;
  grossSubtotalInr: number;
  bundleApplied: boolean;
  bundleDiscountPercent: number;
  bundleDiscountInr: number;
  customDiscountPercent: number;
  customDiscountInr: number;
  planSubtotalInr?: number;
  overdueDuesInr?: number;
  subtotalInr: number;
  gstRatePercent: number;
  taxInr: number;
  totalInr: number;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  monthlyCallLimit: number | null;
  freeNumbersIncluded: number;
};

export type VobizSubAccountStatus = {
  hasSubAccount: boolean;
  subAccountAuthId: string;
  subAccountName?: string;
  subAccountEmail?: string;
  kycMode?: string;
  businessType?: string;
  kycStatus: string;
  kycCallsBlocked: boolean;
  panStatus: string;
  panMasked: string;
  panVerifiedName: string;
  gstStatus: string;
  gstMasked: string;
  gstVerifiedName: string;
  aadhaarStatus: string;
  cinStatus: string;
  kycWidgetUrl: string;
};

export type WorkspaceProductStatus = {
  onboardingCompleted: boolean;
  selectedModule: SelectedModule;
  voiceBillingMode: VoiceBillingMode;
  displayMode: "calls_remaining" | "plan_renewal" | "credits";
  voicePlanKey: string;
  whatsappPlanKey: string;
  planStatus: string;
  planStartedAt: string | null;
  planExpiresAt: string | null;
  bundleDiscountApplied: boolean;
  bundleDiscountPercent: number;
  freeNumbersQuota: number;
  freeNumbersClaimed: number;
  freeNumbersRemaining: number;
  assignedNumbersCount: number;
  walletBalanceCredits: number;
  walletBalanceInr: number;
  walletCurrency: "INR" | "USD";
  isWalletNegative: boolean;
  monthlyCalls: {
    usedInCycle: number;
    limit: number | null;
    remaining: number | null;
    connectedCallsOnly?: boolean;
    resetLabel: string;
  };
  activeVoicePlan: VoicePlanItem | null;
  activeWhatsappPlan: WhatsAppPlanItem | null;
  overrides: {
    customDiscountPercent?: number | null;
    customMonthlyCallLimit?: number | null;
    customFreeNumbers?: number | null;
    customVoicePlanPriceInr?: number | null;
    customWhatsappPlanPriceInr?: number | null;
    notes?: string;
  };
  vobizSubAccount: VobizSubAccountStatus;
  catalog: PlanCatalog;
};

export type PoolNumberItem = {
  _id: string;
  e164: string;
  country: string;
  region: string;
  numberType?: string;
  source?: "owned_pool" | "vobiz_live";
  basePriceInr: number;
  discountedPriceInr: number;
  gstInr: number;
  totalPayableInr: number;
  capabilities: { voice: boolean; sms: boolean };
  status: string;
};

export type PoolListResponse = {
  numbers: PoolNumberItem[];
  freeNumbersRemaining: number;
  freeNumbersQuota: number;
  freeNumbersClaimed: number;
  walletBalanceInr?: number;
  walletCurrency?: "INR" | "USD";
  voiceBillingMode?: VoiceBillingMode;
  vobizSubAccount: VobizSubAccountStatus;
  gstRatePercent: number;
  customDiscountPercent: number;
};

export type PlanCheckoutResponse = RazorpayCheckoutPayload & {
  freeActivation?: boolean;
  status?: WorkspaceProductStatus;
  quote?: PlanQuote;
};

export type PoolOrderCheckoutResponse = RazorpayCheckoutPayload & {
  e164: string;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
};

async function planRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (session?.token) headers.set("Authorization", `Bearer ${session.token}`);
  if (session?.organization?.id) headers.set("x-organization-id", session.organization.id);

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string; message?: string } & T;
  if (!response.ok) {
    throw new Error(payload.message || payload.error || "Request failed.");
  }
  return payload;
}

export const planApi = {
  async getStatus(): Promise<WorkspaceProductStatus> {
    return planRequest<WorkspaceProductStatus>("/api/plans/status");
  },

  async quote(input: {
    selectedModule: SelectedModule;
    voiceBillingMode: VoiceBillingMode;
    voicePlanKey?: string;
    whatsappPlanKey?: string;
  }): Promise<PlanQuote> {
    return planRequest<PlanQuote>("/api/plans/quote", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async saveOnboarding(input: {
    selectedModule: SelectedModule;
    voiceBillingMode: VoiceBillingMode;
    markCompleted?: boolean;
  }): Promise<{ saved: boolean; status: WorkspaceProductStatus }> {
    const res = await planRequest<{ saved: boolean; status: WorkspaceProductStatus }>("/api/plans/onboarding", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await validateStoredSession({ force: true }).catch(() => undefined);
    return res;
  },

  async createPlanOrder(input: {
    selectedModule: SelectedModule;
    voiceBillingMode: VoiceBillingMode;
    voicePlanKey?: string;
    whatsappPlanKey?: string;
  }): Promise<PlanCheckoutResponse> {
    const res = await planRequest<PlanCheckoutResponse>("/api/plans/create-order", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (res.freeActivation) {
      await validateStoredSession({ force: true }).catch(() => undefined);
    }
    return res;
  },

  async verifyPlanPayment(input: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<{ success: boolean; invoiceId?: string; invoiceNumber?: string; status: WorkspaceProductStatus }> {
    const res = await planRequest<{
      success: boolean;
      invoiceId?: string;
      invoiceNumber?: string;
      status: WorkspaceProductStatus;
    }>("/api/plans/verify-payment", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await validateStoredSession({ force: true }).catch(() => undefined);
    return res;
  },

  async createVobizSubAccount(input?: {
    name?: string;
    email?: string;
    businessType?: string;
  }): Promise<{ subAccountAuthId: string; created: boolean }> {
    return planRequest("/api/plans/vobiz/sub-account", {
      method: "POST",
      body: JSON.stringify(input ?? {}),
    });
  },

  async getVobizKycStatus(): Promise<VobizSubAccountStatus> {
    return planRequest("/api/plans/vobiz/kyc/status");
  },

  async verifyPan(
    pan: string,
    options?: { businessType?: string },
  ): Promise<{ result: unknown; status: VobizSubAccountStatus }> {
    return planRequest("/api/plans/vobiz/kyc/verify-pan", {
      method: "POST",
      body: JSON.stringify({ pan, ...(options ?? {}) }),
    });
  },

  async verifyGst(
    gstin: string,
    options?: { businessType?: string },
  ): Promise<{ result: unknown; status: VobizSubAccountStatus }> {
    return planRequest("/api/plans/vobiz/kyc/verify-gst", {
      method: "POST",
      body: JSON.stringify({ gstin, ...(options ?? {}) }),
    });
  },

  async initiateDigiLocker(redirectUrl?: string): Promise<{
    access_request_id?: string;
    digilocker_url?: string;
    status?: string;
  }> {
    return planRequest("/api/plans/vobiz/kyc/digilocker/initiate", {
      method: "POST",
      body: JSON.stringify({ redirectUrl }),
    });
  },

  async verifyDigiLocker(input: {
    accessRequestId: string;
    otp?: string;
  }): Promise<{ result: unknown; status: VobizSubAccountStatus }> {
    return planRequest("/api/plans/vobiz/kyc/digilocker/verify", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async createHostedKycSession(input?: {
    flowType?: "redirect" | "email";
    redirectUrl?: string;
    businessType?: string;
  }): Promise<{
    sessionId?: string;
    session_id?: string;
    widgetUrl?: string;
    widget_url?: string;
    status?: string;
    message?: string;
  }> {
    return planRequest("/api/plans/vobiz/kyc/session", {
      method: "POST",
      body: JSON.stringify({
        flowType: input?.flowType ?? "redirect",
        ...(input?.redirectUrl ? { redirectUrl: input.redirectUrl } : {}),
        ...(input?.businessType ? { businessType: input.businessType } : {}),
      }),
    });
  },

  async listNumberPool(params?: { search?: string; country?: string }): Promise<PoolListResponse> {
    const q = new URLSearchParams();
    if (params?.search?.trim()) q.set("search", params.search.trim());
    if (params?.country?.trim()) q.set("country", params.country.trim());
    const qs = q.toString();
    return planRequest(`/api/plans/number-pool${qs ? `?${qs}` : ""}`);
  },

  async claimFreePoolNumber(input: {
    e164: string;
    label?: string;
    agentId?: string;
  }): Promise<{ claimed: boolean; phone: unknown; subAccountAuthId: string; status: WorkspaceProductStatus }> {
    const res = await planRequest<{
      claimed: boolean;
      phone: unknown;
      subAccountAuthId: string;
      status: WorkspaceProductStatus;
    }>("/api/plans/number-pool/claim-free", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await validateStoredSession({ force: true }).catch(() => undefined);
    return res;
  },

  async buyPoolNumberFromWallet(input: {
    e164: string;
    label?: string;
    agentId?: string;
    country?: string;
    region?: string;
    basePriceInr?: number;
  }): Promise<{
    success: boolean;
    phone: unknown;
    subAccountAuthId: string;
    walletBalanceCredits: number;
    deductedCredits: number;
    status: WorkspaceProductStatus;
  }> {
    const res = await planRequest<{
      success: boolean;
      phone: unknown;
      subAccountAuthId: string;
      walletBalanceCredits: number;
      deductedCredits: number;
      status: WorkspaceProductStatus;
    }>("/api/plans/number-pool/buy-from-wallet", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await validateStoredSession({ force: true }).catch(() => undefined);
    return res;
  },

  async createPoolNumberOrder(input: {
    e164: string;
    label?: string;
    agentId?: string;
    country?: string;
    region?: string;
    basePriceInr?: number;
  }): Promise<PoolOrderCheckoutResponse> {
    return planRequest("/api/plans/number-pool/create-order", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async verifyPoolNumberPayment(input: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<{
    success: boolean;
    prepaidCreditGranted?: boolean;
    message?: string;
    phone: unknown;
    invoiceId?: string;
    invoiceNumber?: string;
  }> {
    const res = await planRequest<{
      success: boolean;
      prepaidCreditGranted?: boolean;
      message?: string;
      phone: unknown;
      invoiceId?: string;
      invoiceNumber?: string;
    }>("/api/plans/number-pool/verify-payment", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await validateStoredSession({ force: true }).catch(() => undefined);
    return res;
  },
};
