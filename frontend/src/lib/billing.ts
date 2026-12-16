import { API_URL } from "@/lib/apiBase";
import { fetchDashboard } from "@/lib/fetchDashboard";
import { cachedApiRequest, invalidateApiCache, peekCachedApiRequest } from "@/lib/apiCache";
import { getAuthHeaders, getSession } from "@/lib/auth";

export type PlanId =
  | "free"
  | "starter"
  | "growth"
  | "enterprise"
  | "calling_starter"
  | "calling_growth"
  | "calling_business"
  | "calling_pack_1500"
  | "calling_custom";

export type CallingPlanDefinition = {
  id: string;
  kind: "calling";
  name: string;
  tagline: string;
  badge?: string;
  priceInr: number;
  gstInr: number;
  totalPayableInr: number;
  gstRateBps: number;
  billingCycle: "monthly" | "pack" | "pay_as_you_go" | "custom";
  dailyCallMin: number | null;
  dailyCallLimit: number | null;
  includedCalls: number | null;
  includedConcurrency?: number;
  unlimitedMessaging: boolean;
  inboundAndOutboundShared: boolean;
  features: string[];
};

export type ConcurrencyPackDefinition = {
  id: string;
  name: string;
  tagline: string;
  badge?: string;
  slots: number;
  priceInr: number;
  gstInr: number;
  totalPayableInr: number;
  gstRateBps: number;
  billingCycle: "monthly";
  features: string[];
};

export type ConcurrencyCapacity = {
  limit: number | null;
  reserved: number;
  legacyOpen: number;
  available: number | null;
  subscriptionStatus: string;
};

export type WhatsAppPlanDefinition = {
  id: "wa_starter" | "wa_growth" | "wa_pro";
  kind: "whatsapp";
  name: string;
  tagline: string;
  badge?: string;
  priceInr: number;
  gstInr: number;
  totalPayableInr: number;
  gstRateBps: number;
  billingCycle: "monthly";
  teamSeats: number;
  razorpayIntegration: boolean;
  broadcastEnabled: boolean;
  broadcastRateInr: number;
  scheduleCampaigns: boolean;
  failedMessageRetry: boolean;
  features: string[];
};

export type CallAllowanceStatus = {
  billingMode: "default" | "per_minute" | "per_call";
  plan: string;
  usesDailyCeiling: boolean;
  dailyCallLimit: number | null;
  dailyConnectedCalls: number;
  dailyRemaining: number | null;
  monthlyConnectedCalls: number;
  totalConnectedCalls: number;
  remainingCalls: number;
  totalPurchasedCalls: number;
  connectedCallsUsed: number;
  exhausted: boolean;
  blocked: boolean;
  blockReason: string;
};

export type BillingPlan = {
  id: string;
  name: string;
  version?: number;
  monthlyPrice: number | null;
  priceAmount?: number;
  setupFeeMinor?: number;
  billingType?: "subscription" | "permanent";
  currency?: string;
  interval?: string;
  includedMinutes?: number;
  includedCredits?: number;
  features?: Record<string, boolean>;
  models?: Record<"stt" | "llm" | "tts", Array<{ key: string; label: string; provider: string; model: string; kind: "realtime" | "pipeline" }>>;
  usagePricing?: {
    mode: "cost_markup" | "fixed_per_minute" | "included_only";
    markupBps: number;
    perMinuteAmountMinor: number;
    minimumCallAmountMinor: number;
  };
  limits: {
    agents: number | null;
    members: number | null;
    phoneNumbers: number | null;
    monthlyMinutes: number | null;
    concurrentCalls?: number | null;
    knowledgeSources?: number | null;
    apiKeys?: number | null;
  };
};

export type CreditWallet = {
  _id: string;
  orgId: string;
  balanceCredits: number;
  lifetimePurchasedCredits: number;
  remainingCalls?: number;
  totalPurchasedCalls?: number;
  connectedCallsUsed?: number;
  currency: string;
  autoReloadEnabled: boolean;
  reloadThresholdCredits: number;
  reloadAmountCredits: number;
  paymentProvider: "" | "internal" | "razorpay";
  lastPaymentStatus: "none" | "pending" | "success" | "failed";
  lastPaymentAmountCredits: number;
  lastPaymentAt?: string;
  lastCheckedAt?: string;
  updatedAt: string;
};

export type BillingTransaction = {
  _id: string;
  orgId: string;
  type: "topup" | "deduction" | "refund" | "auto_reload";
  category: "payment" | "call" | "adjustment" | "auto_reload" | "plan" | "concurrency" | "phone_number";
  amountCredits: number;
  currency: string;
  description: string;
  callId: string;
  balanceAfterCredits: number;
  breakdown?: {
    llm: number;
    stt: number;
    tts: number;
    telephony: number;
    providerCost: number;
    platformFee: number;
    customerCost: number;
    markupMultiplier: number;
    total: number;
  };
  createdAt: string;
};

export type BillingSummary = {
  configured: boolean;
  paymentReadiness: {
    credentialsConfigured: boolean;
    webhookConfigured: boolean;
    mode: "live" | "test" | "unconfigured" | "partner_managed";
    currency: string;
  };
  enterpriseMonthlyUsd?: number;
  enterpriseMonthlyInr?: number;
  displayCurrency?: "INR";
  inrPerUsd?: number;
  billingModel?: "pay_as_you_go" | "per_call" | "white_label_partner_managed" | "white_label_customer_checkout";
  billingMode?: "default" | "per_minute" | "per_call";
  callAllowance?: CallAllowanceStatus;
  callingPlans?: CallingPlanDefinition[];
  whatsappPlans?: WhatsAppPlanDefinition[];
  concurrencyPacks?: ConcurrencyPackDefinition[];
  concurrencyCapacity?: ConcurrencyCapacity;
  concurrencySlotPriceInr?: number;
  defaultFreeConcurrency?: number;
  activeCallingPlan?: CallingPlanDefinition;
  activeWhatsAppPlan?: WhatsAppPlanDefinition | null;
  billingProfile?: { companyName: string; gstin: string; address: string; phone: string; country: string; state: string; postalCode: string };
  canManageBillingProfile?: boolean;
  paymentProvider?: string;
  whiteLabel?: { productName: string; supportEmail: string; managedByPartner: boolean; billingMode?: "manual" | "recharge" | "retail" };
  wallet: CreditWallet;
  creditSettings: {
    currency: string;
    initialCredits: number;
    minimumCallStartCredits: number;
    markupMultiplier: number;
    platformFeeInrPerMinute: number;
  };
  subscription: {
    plan?: PlanId;
    planKey?: string;
    planVersion?: number;
    billingMode?: "default" | "per_minute" | "per_call";
    dailyCallLimit?: number | null;
    concurrentCallLimit?: number | null;
    activeCallSlots?: number;
    customPerMinuteInr?: number | null;
    whatsappPlan?: string;
    whatsappPlanStatus?: string;
    whatsappPeriodEnd?: string;
    provider: "internal" | "razorpay" | string;
    status: "active" | "trialing" | "past_due" | "cancelled" | "incomplete" | "paused";
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    trialEndsAt?: string;
    cancelAtPeriodEnd?: boolean;
    priceSnapshot?: { currency?: string; recurringAmountMinor?: number; setupFeeMinor?: number; trialDays?: number; taxBehavior?: string; interval?: string; billingType?: "subscription" | "permanent" };
    featuresSnapshot?: Record<string, boolean>;
  };
  currentPlan: BillingPlan;
  plans: BillingPlan[];
  usage: {
    agents: number;
    members: number;
    phoneNumbers: number;
    calls: number;
    connectedCallsToday?: number;
    connectedCallsThisMonth?: number;
    connectedCallsTotal?: number;
    minutes: number;
    providerCost: number;
    customerCost: number;
    chargedCredits: number;
    llmTokens: number;
    sttSeconds: number;
    ttsCharacters: number;
  };
  periodUsage?: { minutesUsed: number; minutesRemaining: number };
  invoices: {
    _id: string;
    invoiceNumber: string;
    description: string;
    status: string;
    amountDue?: number;
    amountPaid?: number;
    totalMinor?: number;
    recurringAmountMinor?: number;
    setupFeeMinor?: number;
    taxMinor?: number;
    taxLabel?: string;
    refundedMinor?: number;
    refundStatus?: "none" | "partial" | "full";
    disputeStatus?: string;
    periodStart?: string;
    periodEnd?: string;
    paidAt?: string;
    currency: string;
    hostedInvoiceUrl: string;
    invoicePdf: string;
    createdAt: string;
  }[];
  currentInvoice?: {
    _id: string;
    invoiceNumber: string;
    status: "open" | "paid" | "past_due" | "disputed" | "void" | "refunded";
    currency: "USD" | "INR";
    recurringAmountMinor: number;
    setupFeeMinor: number;
    taxMinor: number;
    taxLabel: string;
    totalMinor: number;
    dueAt: string;
    periodStart: string;
    periodEnd: string;
    paidAt?: string;
    transferStatus?: string;
    refundedMinor?: number;
    refundStatus?: "none" | "partial" | "full";
    disputeStatus?: string;
  } | null;
  recharge?: {
    enabled?: boolean;
    packages: Array<{
      id: string;
      name: string;
      currency: "INR" | "USD";
      priceMinor: number;
      credits: number;
    }>;
    orders: Array<{
      _id: string;
      packageId: string;
      packageName: string;
      currency: "INR" | "USD";
      amountMinor: number;
      credits: number;
      taxRateBps: number;
      status: "pending" | "paid";
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      paidAt?: string;
      createdAt: string;
    }>;
    ready: boolean;
    currency?: string;
    taxRateBps?: number;
    taxLabel?: string;
    reason?: string;
  };
  transactions: BillingTransaction[];
};

export type RazorpayCheckoutPayload = {
  provider: "razorpay";
  kind: "order" | "subscription";
  keyId: string;
  orderId?: string;
  subscriptionId?: string;
  amount: number;
  currency: "USD" | "INR";
  credits?: number;
  name: string;
  description: string;
  prefill: { name?: string; email?: string };
  displayMode?: "cards_only" | "all";
};
async function request<T>(path: string, init: RequestInit = {}) {
  if (!getSession()) throw new Error("Sign in before managing billing.");
  const response = await fetchDashboard(`${API_URL}/api/billing${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
      ...init.headers,
    },
  });
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok) throw new Error(data?.message ?? "Billing request failed.");
  return (data ?? {}) as T;
}

async function downloadInvoice(invoiceId: string) {
  if (!getSession()) throw new Error("Sign in before downloading an invoice.");
  const response = await fetch(`${API_URL}/api/billing/invoices/${encodeURIComponent(invoiceId)}`, {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(data?.message ?? "Invoice download failed.");
  }
  return response.blob();
}

export const billingApi = {
  summary: (force = false) => force
    ? request<BillingSummary>("/summary", { cache: "no-store" })
    : cachedApiRequest("billing", "/summary", 15_000, () => request<BillingSummary>("/summary")),
  peekSummary: () => peekCachedApiRequest<BillingSummary>("billing", "/summary"),
  transactions: (limit = 50) => request<{ transactions: BillingTransaction[] }>("/transactions?limit=" + limit),
  topUp: (amountInr: number) =>
    request<RazorpayCheckoutPayload>("/top-up", {
      method: "POST",
      body: JSON.stringify({ amountInr }),
    }),
  verifyTopUp: async (result: { razorpay_order_id?: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const verified = await request<{ success: boolean; credits: number; invoiceId: string }>("/razorpay/verify", {
      method: "POST",
      body: JSON.stringify(result),
    });
    invalidateApiCache("billing");
    return verified;
  },
  createPlanOrder: (planId: string) =>
    request<RazorpayCheckoutPayload & { planId: string; planName: string }>("/plans/order", {
      method: "POST",
      body: JSON.stringify({ planId }),
    }),
  verifyPlanPayment: async (result: { razorpay_order_id?: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const verified = await request<{ success: boolean; planId: string; remainingCalls: number; invoiceId: string }>("/plans/verify", {
      method: "POST",
      body: JSON.stringify(result),
    });
    invalidateApiCache("billing");
    return verified;
  },
  createConcurrencyOrder: (packId: string) =>
    request<RazorpayCheckoutPayload & { packId: string; packName: string; slots: number }>("/concurrency/order", {
      method: "POST",
      body: JSON.stringify({ packId }),
    }),
  verifyConcurrencyPayment: async (result: { razorpay_order_id?: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const verified = await request<{ success: boolean; packId: string; slotsAdded: number; concurrentCallLimit: number; invoiceId: string }>("/concurrency/verify", {
      method: "POST",
      body: JSON.stringify(result),
    });
    invalidateApiCache("billing");
    return verified;
  },
  purchaseConcurrencyFromWallet: async (additionalSlots: number, idempotencyKey?: string) => {
    const result = await request<{
      success: boolean;
      slotsAdded: number;
      previousLimit: number;
      concurrentCallLimit: number;
      costInr: number;
      wallet: CreditWallet;
      concurrencyCapacity: ConcurrencyCapacity;
    }>("/concurrency/purchase-wallet", {
      method: "POST",
      body: JSON.stringify({ additionalSlots, ...(idempotencyKey ? { idempotencyKey } : {}) }),
    });
    invalidateApiCache("billing");
    return result;
  },
  whiteLabelCheckout: async () => {
    const checkout = await request<(RazorpayCheckoutPayload & { settled: false }) | { settled: true; invoice: BillingSummary["currentInvoice"] }>("/white-label/checkout", {
      method: "POST",
      body: JSON.stringify({}),
    });
    if (checkout.settled) invalidateApiCache("billing");
    return checkout;
  },
  verifyWhiteLabelCheckout: async (result: { razorpay_order_id?: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const verified = await request<{ success: boolean; invoice: BillingSummary["currentInvoice"] }>("/white-label/verify", {
      method: "POST",
      body: JSON.stringify(result),
    });
    invalidateApiCache("billing");
    return verified;
  },
  whiteLabelRecharge: (packageId: string) =>
    request<RazorpayCheckoutPayload>("/white-label/recharge", {
      method: "POST",
      body: JSON.stringify({ packageId }),
    }),
  verifyWhiteLabelRecharge: async (result: { razorpay_order_id?: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const verified = await request<{ success: boolean; credits: number; rechargeId: string }>("/white-label/recharge/verify", {
      method: "POST",
      body: JSON.stringify(result),
    });
    invalidateApiCache("billing");
    return verified;
  },
  downloadWhiteLabelRechargeInvoice: async (rechargeId: string) => {
    if (!getSession()) throw new Error("Sign in before downloading an invoice.");
    const response = await fetch(`${API_URL}/api/billing/white-label/recharge/${encodeURIComponent(rechargeId)}/invoice`, {
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message ?? "Invoice download failed.");
    }
    return response.blob();
  },
  updateAutoReload: async (input: { enabled: boolean; thresholdCredits: number; reloadAmountCredits: number }) => {
    const result = await request<{ wallet: CreditWallet }>("/auto-reload", {
      method: "PUT",
      body: JSON.stringify(input),
    });
    invalidateApiCache("billing");
    return result;
  },
  checkout: (plan: Exclude<PlanId, "free">) =>
    request<RazorpayCheckoutPayload>("/checkout", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }),
  verifySubscription: async (result: { razorpay_subscription_id?: string; razorpay_payment_id: string; razorpay_signature: string }) => {
    const verified = await request<{ success: boolean; status: string }>("/razorpay/subscription/verify", {
      method: "POST",
      body: JSON.stringify(result),
    });
    invalidateApiCache("billing");
    return verified;
  },
  cancelSubscription: async (immediate = false) => {
    const cancelled = await request<{ subscription: { status: string } }>("/razorpay/subscription/cancel", {
      method: "POST",
      body: JSON.stringify({ immediate }),
    });
    invalidateApiCache("billing");
    return cancelled;
  },
  downloadInvoice,
  updateBillingProfile: async (input: { companyName: string; gstin: string; address: string; phone: string; country: string; state: string; postalCode: string; completeOnboarding?: boolean; termsAccepted?: boolean }) => {
    const result = await request<{ billingProfile: NonNullable<BillingSummary["billingProfile"]> }>("/profile", {
      method: "PUT",
      body: JSON.stringify(input),
    });
    invalidateApiCache("billing");
    return result;
  },
  downloadWhiteLabelInvoice: async (invoiceId: string) => {
    if (!getSession()) throw new Error("Sign in before downloading an invoice.");
    const response = await fetch(`${API_URL}/api/billing/white-label/invoices/${encodeURIComponent(invoiceId)}`, {
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message ?? "Invoice download failed.");
    }
    return response.blob();
  },
};
