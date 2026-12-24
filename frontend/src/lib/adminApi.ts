import { API_URL } from "@/lib/apiBase";
import { getAuthHeaders } from "@/lib/auth";

export type AdminSection =
  | "overview"
  | "users"
  | "plans"
  | "operations"
  | "economics"
  | "invoices"
  | "white-label"
  | "support"
  | "emails"
  | "team"
  | "audit";

export type AdminPlanVoiceItem = {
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

export type AdminPlanWhatsAppItem = {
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

export type AdminPlanCatalogResponse = {
  catalog: {
    gstRatePercent: number;
    bundleDiscountPercent: number;
    extraPhoneNumberMonthlyInr: number;
    voicePlans: AdminPlanVoiceItem[];
    whatsappPlans: AdminPlanWhatsAppItem[];
    updatedByEmail?: string;
    updatedAt?: string;
  };
  vobizMaster: {
    configured: boolean;
    accountMode?: "normal_master" | "partner_api";
    source: string;
    authId: string;
    inboundTrunkId?: string;
    outboundTrunkId?: string;
    updatedByEmail?: string;
    updatedAt?: string | null;
  };
};

export type AdminVobizKycRequest = {
  orgId: string;
  orgName: string;
  orgSlug: string;
  ownerName: string;
  ownerEmail: string;
  gstinOnProfile: string;
  subAccountAuthId: string;
  businessType: string;
  kycStatus: string;
  kycCallsBlocked: boolean;
  panStatus: string;
  panMasked: string;
  panVerifiedName: string;
  gstStatus: string;
  gstMasked: string;
  gstVerifiedName: string;
  kycLastCheckedAt?: string | null;
};

export type AdminVobizPoolNumber = {
  _id: string;
  e164: string;
  providerNumberId?: string;
  country: string;
  region: string;
  monthlyPriceInr: number;
  status: "available" | "reserved" | "assigned";
  assignedOrgId?: string;
  assignedOrgName?: string;
  assignedSubAccountId?: string;
  reservedByOrgId?: string;
  reservedByOrgName?: string;
  isFreePlanNumber?: boolean;
  notes?: string;
};

export type DisplayCurrency = "INR" | "USD";

export type AdminAnalyticsResponse = {
  range: { days: number; from: string; to: string; isAll: boolean };
  inrPerUsd: number;
  summary: {
    totalOrganizations: number;
    activeOrganizations: number;
    suspendedOrganizations: number;
    archivedOrganizations: number;
    directOrganizations: number;
    whiteLabelPartnerOrgs: number;
    whiteLabelCustomerOrgs: number;
    whiteLabelAccountsTotal: number;
    whiteLabelAccountsActive: number;
    totalUsers: number;
    verifiedUsers: number;
    twoFactorUsers: number;
    activeSessions24h: number;
    calls: {
      total: number;
      completed: number;
      failed: number;
      active: number;
      totalDurationMinutes: number;
      avgDurationSeconds: number;
      avgLatencyMs: number;
      totalCallCost: number;
      totalPlatformFee: number;
      llmTokens: number;
    };
    modules: {
      agentsCount: number;
      activeAgentsCount: number;
      phoneNumbersCount: number;
      campaignsCount: number;
      runningCampaignsCount: number;
      automationsCount: number;
      knowledgeSourcesCount: number;
      whatsappConversationsCount: number;
      whatsappCampaignsCount: number;
      apiKeysCount: number;
      teamMembersCount: number;
    };
    finance: {
      totalWalletBalanceInr: number;
      totalLifetimeCreditsInr: number;
      directInvoicesCount: number;
      directPaidInvoicesCount: number;
      directRevenueInr: number;
      directSubtotalInr: number;
      directTaxInr: number;
      gstInvoicesCount: number;
      wlPartnerInvoicesCount: number;
      wlPartnerRevenueInr: number;
      wlCustomerInvoicesCount: number;
      wlCustomerRevenueInr: number;
      wlRechargeOrdersCount: number;
      wlRechargeRevenueInr: number;
      totalEcosystemRevenueInr: number;
    };
    emails: {
      sent: number;
      preview: number;
      failed: number;
    };
  };
  moduleUsage: Array<{ key: string; label: string; count: number }>;
  dailySeries: Array<{
    date: string;
    calls: number;
    completedCalls: number;
    durationMinutes: number;
    callCost: number;
    signups: number;
    revenueInr: number;
    invoices: number;
  }>;
  callStatusBreakdown: Array<{ status: string; count: number }>;
  callDirectionBreakdown: Array<{ direction: string; count: number }>;
  topOrganizations: Array<{
    orgId: string;
    name: string;
    slug: string;
    lifecycleStatus: string;
    ownerName: string;
    ownerEmail: string;
    accountType: "direct" | "wl_partner" | "wl_customer";
    calls: number;
    completedCalls: number;
    durationMinutes: number;
    totalCost: number;
    walletBalance: number;
    walletCurrency: string;
  }>;
  recentSignups: Array<{
    _id: string;
    name: string;
    slug: string;
    lifecycleStatus?: string;
    plan?: string;
    createdAt: string;
    whiteLabelAccountId?: string;
    whiteLabelOwnerAccountId?: string;
    ownerUserId?: { name?: string; email?: string; emailVerified?: boolean; twoFactorEnabled?: boolean } | null;
  }>;
};

export type AdminUserRow = {
  _id: string;
  name: string;
  slug: string;
  lifecycleStatus: "active" | "suspended" | "archived";
  plan: string;
  provisioningSource?: string;
  referralCode?: string;
  businessDetailsRequired?: boolean;
  createdAt: string;
  billingProfile?: {
    gstin?: string;
    address?: string;
    phone?: string;
    country?: string;
    state?: string;
    postalCode?: string;
  };
  accountType: "direct" | "wl_partner" | "wl_customer";
  owner: {
    _id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    lastLoginAt?: string;
    lastLoginIp?: string;
    lockUntil?: string;
    termsAcceptedAt?: string;
    createdAt: string;
  } | null;
  wallet: {
    balanceCredits: number;
    lifetimePurchasedCredits: number;
    currency: string;
    lastPaymentAt?: string;
    lastPaymentStatus?: string;
  } | null;
  whiteLabelAccount: {
    _id: string;
    name: string;
    slug: string;
    status: string;
    billingStatus: string;
  } | null;
  metrics: {
    invoiceCount: number;
    paidMinor: number;
    invoiceCurrency: string;
    totalCalls: number;
    totalMinutes: number;
    totalCallCost: number;
    lastCallAt?: string | null;
    agentsCount: number;
    phoneNumbersCount: number;
    campaignsCount: number;
    membersCount: number;
  };
  proofs: {
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    hasGstin: boolean;
    hasBillingAddress: boolean;
    businessDetailsComplete: boolean;
  };
};

export type AdminUsersListResponse = {
  page: number;
  limit: number;
  total: number;
  inrPerUsd?: number;
  summary: {
    total: number;
    active: number;
    suspended: number;
    direct: number;
    wlPartners: number;
    wlCustomers: number;
  };
  users: AdminUserRow[];
};

export type AdminInvoiceRecord = {
  _id: string;
  orgId: string;
  orgIdStr?: string;
  orgName?: string;
  orgSlug?: string;
  invoiceNumber: string;
  provider: string;
  paymentMethod?: string;
  paymentReference?: string;
  status: string;
  description: string;
  amountDue: number;
  amountPaid: number;
  subtotalMinor?: number;
  taxRateBps?: number;
  taxMinor?: number;
  customerGstin?: string;
  effectiveGstin?: string;
  effectiveState?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerBillingAddress?: string;
  currency: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  createdAt: string;
};

export type AdminUserDetailResponse = {
  inrPerUsd?: number;
  organization: AdminUserRow & {
    updatedAt?: string;
    whiteLabelAccountId?: string;
    whiteLabelOwnerAccountId?: string;
    productProfile?: {
      onboardingCompleted?: boolean;
      selectedModule?: "voice" | "whatsapp" | "both";
      voiceBillingMode?: "per_minute" | "call_plan";
      voicePlanKey?: string;
      whatsappPlanKey?: string;
      planStatus?: string;
      planStartedAt?: string | null;
      planExpiresAt?: string | null;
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
        businessType?: string;
        kycStatus?: string;
        kycCallsBlocked?: boolean;
        panStatus?: string;
        panMasked?: string;
        panVerifiedName?: string;
        gstStatus?: string;
        gstMasked?: string;
        gstVerifiedName?: string;
        kycLastCheckedAt?: string | null;
      };
    };
  };
  owner: AdminUserRow["owner"] & { platformRole?: string; loginAttempts?: number } | null;
  members: Array<{
    _id: string;
    role: string;
    joinedAt?: string;
    userId?: { _id: string; name: string; email: string; emailVerified: boolean; twoFactorEnabled: boolean; lastLoginAt?: string } | null;
  }>;
  activeSessions: Array<{ _id: string; device: string; ip: string; lastSeenAt: string; expiresAt: string }>;
  wallet: (NonNullable<AdminUserRow["wallet"]> & { autoReloadEnabled?: boolean; reloadThresholdCredits?: number; reloadAmountCredits?: number; paymentProvider?: string }) | null;
  subscription: Record<string, unknown> | null;
  whiteLabelContext: {
    role: "partner" | "customer";
    account: Record<string, unknown> | null;
    brands: Array<{ _id: string; key: string; status: string; isDefault: boolean; branding?: { productName?: string; companyName?: string } }>;
    domains: Array<{ _id: string; hostname: string; kind: string; status: string; tls?: { status?: string } }>;
    partnerInvoices: Array<{ _id: string; invoiceNumber: string; status: string; totalMinor: number; taxMinor: number; currency: string; razorpayPaymentId?: string; createdAt: string }>;
    wlCustomerCount: number;
  } | null;
  analytics: {
    days: number;
    summary: {
      totalCalls: number;
      completedCalls: number;
      failedCalls: number;
      activeCalls: number;
      totalDurationMinutes: number;
      avgDurationSeconds: number;
      avgLatencyMs: number;
      totalCost: number;
      costCurrency?: string;
      llmTokens: number;
      sttSeconds: number;
      ttsCharacters: number;
    };
    dailySeries: Array<{ date: string; calls: number; completed: number; durationMinutes: number; cost: number }>;
    byDirection: Array<{ _id: string; count: number }>;
    bySentiment: Array<{ _id: string; count: number }>;
    resources: {
      agentsCount: number;
      agents: Array<{ _id: string; name: string; status: string; providerModel: string; language?: string }>;
      phoneNumbersCount: number;
      phoneNumbers: Array<{ _id: string; number: string; label: string; direction: string; provider: string; status?: string }>;
      campaignsCount: number;
      automationsCount: number;
      knowledgeCount: number;
      whatsappConversationsCount: number;
      apiKeysCount: number;
    };
  };
  invoices: AdminInvoiceRecord[];
  wlCustomerInvoices: Array<{ _id: string; invoiceNumber: string; status: string; totalMinor: number; currency: string; razorpayPaymentId?: string; createdAt: string }>;
  wlRechargeOrders: Array<{ _id: string; packageName: string; status: string; amountMinor: number; credits: number; currency: string; razorpayPaymentId?: string; createdAt: string }>;
  transactions: Array<{ _id: string; type: string; category: string; amountCredits: number; balanceAfterCredits: number; currency: string; description: string; razorpayPaymentId?: string; callId?: string; createdAt: string }>;
  emails: Array<{ _id: string; to: string; subject: string; kind: string; status: string; errorMessage?: string; createdAt: string }>;
  auditLogs: Array<{ _id: string; action: string; actorEmail: string; resource: string; reason?: string; createdAt: string }>;
};

export type AdminInvoicesListResponse = {
  page: number;
  limit: number;
  total: number;
  inrPerUsd?: number;
  summary: {
    totalInvoices: number;
    paidCount: number;
    b2bCount: number;
    b2cCount: number;
    subtotalInr: number;
    taxInr: number;
    totalInr: number;
  };
  invoices: AdminInvoiceRecord[];
};

export type AdminWhiteLabelOverviewResponse = {
  inrPerUsd?: number;
  summary: {
    totalPartners: number;
    activePartners: number;
    onboardingPartners: number;
    suspendedPartners: number;
    totalEndCustomers: number;
    activeEndCustomers: number;
    suspendedEndCustomers: number;
    totalPartnerWalletCreditsInr: number;
    totalCustomerWalletCreditsInr: number;
    totalWhiteLabelCreditsInr: number;
    totalPartnerPaidInr: number;
    customerInvoicesPaidInr: number;
    rechargeOrdersPaidInr: number;
    publishedBrandsCount: number;
    activeDomainsCount: number;
  };
  partners: Array<{
    _id: string;
    name: string;
    slug: string;
    status: string;
    billingStatus: string;
    createdAt: string;
    ownerOrgId: string;
    ownerOrgName: string;
    ownerOrgStatus: string;
    ownerUser: { name: string; email: string; emailVerified: boolean; twoFactorEnabled: boolean; lastLoginAt?: string } | null;
    wallet: { balanceCredits: number; lifetimePurchasedCredits: number; currency: string; lastPaymentStatus?: string } | null;
    contract: { currency: string; platformFeeMinor: number; setupFeeMinor?: number; includedCredits: number; wholesaleMarkupBps: number; usageBillingMode?: string };
    limits: { customerOrganizations: number; brands: number };
    onboarding?: { approvedAt?: string; activatedAt?: string; suspendedAt?: string; suspensionReason?: string };
    proofs: {
      emailVerified: boolean;
      twoFactorEnabled: boolean;
      taxRegistrationId: string;
      taxLabel: string;
      razorpayLinkedAccountId: string;
      gatewayMode: string;
      retailBillingEnabled: boolean;
      brandsTotal: number;
      brandsPublished: number;
      domainsTotal: number;
      domainsActive: number;
      domains: Array<{ _id: string; hostname: string; kind: string; status: string; tls?: { status?: string } }>;
      plansPublished: number;
      plansTotal: number;
      partnerInvoicesPaid: number;
      partnerInvoicesOpen: number;
      partnerPaidInr: number;
      latestPaymentId: string;
    };
    customersCount: number;
    customers: Array<{
      _id: string;
      name: string;
      slug: string;
      lifecycleStatus: string;
      createdAt: string;
      owner: { name: string; email: string; emailVerified: boolean; twoFactorEnabled: boolean; lastLoginAt?: string } | null;
      wallet: { balanceCredits: number; lifetimePurchasedCredits: number; currency: string } | null;
      subscription: { planKey: string; planName: string; status: string; billingMode?: string; currentPeriodEnd?: string } | null;
      usage: { calls: number; minutes: number; cost: number };
      proofs: {
        emailVerified: boolean;
        twoFactorEnabled: boolean;
        hasGstin: boolean;
        paidInvoicesCount: number;
        paidRechargesCount: number;
        paidAmountMinor: number;
        latestPaymentId: string;
      };
    }>;
    partnerInvoices: Array<{ _id: string; invoiceNumber: string; status: string; totalMinor: number; taxMinor: number; currency: string; razorpayPaymentId?: string; createdAt: string }>;
  }>;
  recentPaymentProofs: Array<{
    kind: "partner_invoice" | "customer_invoice" | "customer_recharge";
    _id: string;
    invoiceNumber: string;
    accountId: string;
    orgId: string;
    amountMinor: number;
    taxMinor: number;
    currency: string;
    status: string;
    paymentId: string;
    createdAt: string;
  }>;
};

export type AdminEmailAttachmentPayload = {
  filename: string;
  contentBase64: string;
  contentType: string;
  disposition?: "attachment" | "inline";
};

export type AdminEmailsListResponse = {
  page: number;
  limit: number;
  total: number;
  summary: { sent: number; preview: number; failed: number };
  deliveries: Array<{
    _id: string;
    to: string;
    subject: string;
    kind: string;
    status: "sent" | "preview" | "failed";
    providerId?: string;
    errorMessage?: string;
    attachmentNames?: string[];
    attachmentCount?: number;
    createdAt: string;
    userId?: { _id: string; name: string; email: string } | null;
  }>;
};

export type OperationsCallsResponse = {
  page: number;
  limit: number;
  total: number;
  inrPerUsd: number;
  summary: {
    liveCalls: number;
    total24h: number;
    completed24h: number;
    failed24h: number;
    avgLatency24h: number;
  };
  calls: Array<{
    _id: string;
    orgId: string;
    orgName: string;
    ownerEmail: string;
    agentName: string;
    agentModel: string;
    direction: string;
    status: string;
    callerNumber: string;
    calledNumber: string;
    livekitRoomName: string;
    durationSeconds: number;
    avgLatencyMs: number;
    providers: { llm: string; stt: string; tts: string };
    endReason: string;
    errorMessage: string;
    costUsd: number;
    startedAt?: string;
    endedAt?: string;
    createdAt: string;
  }>;
};

export type OperationsTelephonyResponse = {
  page: number;
  limit: number;
  total: number;
  summary: {
    totalNumbers: number;
    readyNumbers: number;
    assignedNumbers: number;
    unassignedNumbers: number;
    byProvider: Array<{ provider: string; count: number }>;
  };
  numbers: Array<{
    _id: string;
    number: string;
    label: string;
    direction: string;
    region: string;
    provider: string;
    status: string;
    monthlyFee: number;
    currency: string;
    orgId: string;
    orgName: string;
    ownerEmail: string;
    agentName: string | null;
    createdAt: string;
  }>;
};

export type OperationsWebhooksResponse = {
  inrPerUsd: number;
  summary: {
    processed: number;
    failed: number;
    processing: number;
    unpaidDirectCount: number;
    unpaidPartnerCount: number;
  };
  events: Array<{
    _id: string;
    digest: string;
    event: string;
    status: "processing" | "processed" | "failed";
    attempts: number;
    errorMessage?: string;
    processedAt?: string;
    createdAt: string;
  }>;
  unpaidDirectInvoices: Array<{
    _id: string;
    invoiceNumber: string;
    status: string;
    amountDue: number;
    currency: string;
    createdAt: string;
    orgId?: { _id: string; name: string; slug: string } | null;
  }>;
  unpaidPartnerInvoices: Array<{
    _id: string;
    invoiceNumber: string;
    status: string;
    totalMinor: number;
    currency: string;
    dueAt: string;
    accountId?: { _id: string; name: string; slug: string } | null;
  }>;
};

export type OperationsEconomicsResponse = {
  days: number | "all";
  inrPerUsd: number;
  economics: {
    calls: number;
    minutes: number;
    llmCostUsd: number;
    sttCostUsd: number;
    ttsCostUsd: number;
    telephonyCostUsd: number;
    providerCostUsd: number;
    platformFeeUsd: number;
    customerCostUsd: number;
    grossMarginUsd: number;
    marginPercent: number;
  };
  workspaceEconomics: Array<{
    orgId: string;
    orgName: string;
    ownerEmail: string;
    calls: number;
    minutes: number;
    providerCostUsd: number;
    platformFeeUsd: number;
    customerCostUsd: number;
    grossMarginUsd: number;
    marginPercent: number;
  }>;
  lowBalanceAlerts: Array<{
    orgId: string;
    orgName: string;
    ownerName: string;
    ownerEmail: string;
    balanceCredits: number;
    currency: string;
    balanceInr: number;
    agentsCount: number;
  }>;
  churnAlerts: Array<{
    orgId: string;
    orgName: string;
    ownerName: string;
    ownerEmail: string;
    lastLoginAt?: string | null;
    agentsCount: number;
    walletBalanceInr: number;
  }>;
  referrals: Array<{
    code: string;
    signups: number;
    activeOrgs: number;
    paidInvoicesCount: number;
    revenueInr: number;
  }>;
};

export type AdminSupportCasesResponse = {
  page: number;
  limit: number;
  total: number;
  summary: { newCount: number; contactedCount: number; resolvedCount: number; openBugsCount: number };
  cases: Array<{
    _id: string;
    caseNumber: string;
    type: "service" | "support" | "bug";
    orgId?: string;
    userId?: string;
    name: string;
    phone: string;
    email: string;
    service: string;
    bugSummary?: string;
    company: string;
    message: string;
    sourcePage: string;
    viewport?: string;
    userAgent?: string;
    status: "new" | "contacted" | "resolved";
    emailStatus: string;
    createdAt: string;
  }>;
};

export type AdminAnnouncementConfig = {
  enabled: boolean;
  tone: "info" | "success" | "warning";
  title: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  updatedAt: string;
  updatedBy: string;
};

export type WorkspaceDiagnosticSnapshot = {
  organization: { _id: string; name: string; slug: string; lifecycleStatus: string; plan: string };
  recentCalls: Array<{
    _id: string;
    direction: string;
    status: string;
    callerNumber: string;
    calledNumber: string;
    durationSeconds: number;
    endReason: string;
    errorMessage: string;
    avgResponseLatencyMs: number;
    createdAt: string;
  }>;
  agents: Array<{ _id: string; name: string; status: string; providerModel: string; language?: string; updatedAt: string }>;
  campaigns: Array<{ _id: string; name: string; status: string; scheduledAt?: string; createdAt: string }>;
  automations: Array<{ _id: string; name: string; status: string; triggerType?: string; updatedAt: string }>;
  webhooks: Array<{ _id: string; name: string; url: string; events: string[]; enabled: boolean }>;
  webhookDeliveries: Array<{ _id: string; event: string; status: string; responseStatus: number; errorMessage?: string; attempts: number; createdAt: string }>;
  apiKeys: Array<{ _id: string; name: string; keyPrefix: string; scopes: string[]; lastUsedAt?: string; revokedAt?: string }>;
};

export type AdminAuditLogsResponse = {
  auditLogs: Array<{
    _id: string;
    action: string;
    actorEmail: string;
    resource: string;
    resourceId?: string;
    reason?: string;
    createdAt: string;
    actorUserId?: { name?: string; email?: string } | null;
  }>;
  pagination: { page: number; limit: number; total: number; pages: number };
};

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}/api/platform/admin${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...getAuthHeaders(),
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message || `Request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export const adminApi = {
  analytics(days: number | "all") {
    return adminFetch<AdminAnalyticsResponse>(`/analytics?days=${encodeURIComponent(String(days))}`);
  },
  users(params: { page?: number; limit?: number; q?: string; type?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.q) query.set("q", params.q);
    if (params.type && params.type !== "all") query.set("type", params.type);
    if (params.status && params.status !== "all") query.set("status", params.status);
    return adminFetch<AdminUsersListResponse>(`/users?${query.toString()}`);
  },
  userDetail(orgId: string, days: number | "all" = 30) {
    return adminFetch<AdminUserDetailResponse>(`/users/${encodeURIComponent(orgId)}?days=${encodeURIComponent(String(days))}`);
  },
  updateUserStatus(orgId: string, body: { status: "active" | "suspended"; reason: string; notifyUser?: boolean }) {
    return adminFetch<{ organization: { id: string; name: string; lifecycleStatus: string }; emailStatus: string }>(
      `/users/${encodeURIComponent(orgId)}/status`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
  },
  deleteUser(orgId: string, body: { confirmation: string; reason: string }) {
    return adminFetch<{ deleted: boolean; orgId: string; name: string; ownerUserDeleted: boolean }>(
      `/users/${encodeURIComponent(orgId)}`,
      { method: "DELETE", body: JSON.stringify(body) },
    );
  },
  assignCredits(orgId: string, body: { amountCredits: number; currency: "INR" | "USD"; mode: "add" | "set"; reason: string }) {
    return adminFetch<{ amountCredits: number; balanceAfterCredits: number; currency: string }>(
      `/users/${encodeURIComponent(orgId)}/credits`,
      { method: "POST", body: JSON.stringify(body) },
    );
  },
  recordOfflinePayment(
    orgId: string,
    body: {
      amount: number;
      currency: "INR" | "USD";
      taxMode: "inclusive" | "exclusive";
      gstRatePercent: number;
      paymentMethod: string;
      referenceNumber: string;
      paymentDate?: string;
      note?: string;
      notifyUser?: boolean;
    },
  ) {
    return adminFetch<{
      invoice: AdminInvoiceRecord;
      creditsAdded: number;
      balanceAfterCredits: number;
      walletCurrency: string;
      emailStatus: string;
    }>(`/users/${encodeURIComponent(orgId)}/offline-payment`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  sendEmail(body: {
    recipientOrgIds?: string[];
    to?: string;
    cc?: string;
    bcc?: string;
    replyTo?: string;
    subject: string;
    message: string;
    categoryLabel?: string;
    kind?: string;
    attachments?: AdminEmailAttachmentPayload[];
  }) {
    return adminFetch<{ sentCount: number; failedCount: number; results: Array<{ email: string; status: string; error?: string }> }>(
      "/emails/send",
      { method: "POST", body: JSON.stringify(body) },
    );
  },
  emails(params: { page?: number; q?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.q) query.set("q", params.q);
    if (params.status && params.status !== "all") query.set("status", params.status);
    return adminFetch<AdminEmailsListResponse>(`/emails?${query.toString()}`);
  },
  invoices(params: { page?: number; limit?: number; q?: string; status?: string; gstOnly?: boolean; from?: string; to?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.q) query.set("q", params.q);
    if (params.status && params.status !== "all") query.set("status", params.status);
    if (params.gstOnly) query.set("gstOnly", "true");
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    return adminFetch<AdminInvoicesListResponse>(`/invoices?${query.toString()}`);
  },
  async fetchInvoiceHtml(orgId: string, invoiceId: string) {
    const response = await fetch(
      `${API_URL}/api/platform/admin/invoices/${encodeURIComponent(orgId)}/${encodeURIComponent(invoiceId)}`,
      { credentials: "include", headers: getAuthHeaders() },
    );
    if (!response.ok) throw new Error("Could not load tax invoice.");
    return response.text();
  },
  async fetchPartnerInvoiceHtml(invoiceId: string) {
    const response = await fetch(
      `${API_URL}/api/platform/admin/white-label/partner-invoices/${encodeURIComponent(invoiceId)}`,
      { credentials: "include", headers: getAuthHeaders() },
    );
    if (!response.ok) throw new Error("Could not load partner invoice.");
    return response.text();
  },
  async exportGstCsv(params: { q?: string; status?: string; gstOnly?: boolean; from?: string; to?: string }) {
    const query = new URLSearchParams({ exportCsv: "true" });
    if (params.q) query.set("q", params.q);
    if (params.status && params.status !== "all") query.set("status", params.status);
    if (params.gstOnly) query.set("gstOnly", "true");
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    const response = await fetch(`${API_URL}/api/platform/admin/invoices?${query.toString()}`, {
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error("Could not export GST CSV.");
    return response.blob();
  },
  whiteLabelOverview() {
    return adminFetch<AdminWhiteLabelOverviewResponse>("/white-label/overview");
  },
  teamDirectory() {
    return adminFetch<AdminTeamDirectoryResponse>("/team");
  },
  upsertTeamMember(body: {
    email: string;
    name?: string;
    password?: string;
    teamName?: string;
    permissions: string[];
    active?: boolean;
    leaderId?: string | null;
  }) {
    return adminFetch<{
      createdAccount: boolean;
      generatedPassword?: string;
      member: { id: string; name: string; email: string };
    }>("/team", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  updateTeamMember(
    userId: string,
    body: {
      permissions?: string[];
      teamName?: string;
      active?: boolean;
      leaderId?: string | null;
      name?: string;
    },
  ) {
    return adminFetch<{ member: { id: string; name: string; email: string } }>(
      `/team/${encodeURIComponent(userId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
    );
  },
  removeTeamMember(userId: string) {
    return adminFetch<{ removed: boolean; id: string }>(
      `/team/${encodeURIComponent(userId)}`,
      { method: "DELETE" },
    );
  },
  auditLogs(page = 1, action = "") {
    const query = new URLSearchParams({ page: String(page), limit: "50" });
    if (action) query.set("action", action);
    return adminFetch<AdminAuditLogsResponse>(`/audit-log?${query.toString()}`);
  },
  workspaceSnapshot(orgId: string) {
    return adminFetch<WorkspaceDiagnosticSnapshot>(`/users/${encodeURIComponent(orgId)}/workspace-snapshot`);
  },
  forceLogout(orgId: string, reason = "Admin forced session logout") {
    return adminFetch<{ revokedCount: number }>(`/users/${encodeURIComponent(orgId)}/force-logout`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
  bulkUpdateStatus(body: { orgIds: string[]; status: "active" | "suspended"; reason: string }) {
    return adminFetch<{ updatedCount: number }>("/users/bulk-status", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  operationsCalls(params: { page?: number; status?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.status && params.status !== "all") query.set("status", params.status);
    if (params.q) query.set("q", params.q);
    return adminFetch<OperationsCallsResponse>(`/operations/calls?${query.toString()}`);
  },
  operationsTelephony(params: { page?: number; status?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.status && params.status !== "all") query.set("status", params.status);
    if (params.q) query.set("q", params.q);
    return adminFetch<OperationsTelephonyResponse>(`/operations/telephony?${query.toString()}`);
  },
  operationsWebhooks(params: { status?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params.status && params.status !== "all") query.set("status", params.status);
    if (params.q) query.set("q", params.q);
    return adminFetch<OperationsWebhooksResponse>(`/operations/webhooks?${query.toString()}`);
  },
  operationsEconomics(days: number | "all" = 30) {
    return adminFetch<OperationsEconomicsResponse>(`/operations/economics?days=${encodeURIComponent(String(days))}`);
  },
  supportCases(params: { page?: number; status?: string; type?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.status && params.status !== "all") query.set("status", params.status);
    if (params.type && params.type !== "all") query.set("type", params.type);
    if (params.q) query.set("q", params.q);
    return adminFetch<AdminSupportCasesResponse>(`/operations/support-cases?${query.toString()}`);
  },
  updateSupportCase(caseId: string, status: "new" | "contacted" | "resolved") {
    return adminFetch<{ customerCase: unknown }>(`/operations/support-cases/${encodeURIComponent(caseId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  getAnnouncement() {
    return adminFetch<{ announcement: AdminAnnouncementConfig }>("/operations/announcements");
  },
  saveAnnouncement(body: Omit<AdminAnnouncementConfig, "updatedAt" | "updatedBy">) {
    return adminFetch<{ announcement: AdminAnnouncementConfig }>("/operations/announcements", {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  getPlanCatalog() {
    return adminFetch<AdminPlanCatalogResponse>("/plans/catalog");
  },
  updatePlanCatalog(body: {
    gstRatePercent: number;
    bundleDiscountPercent: number;
    extraPhoneNumberMonthlyInr: number;
    voicePlans: AdminPlanVoiceItem[];
    whatsappPlans: AdminPlanWhatsAppItem[];
  }) {
    return adminFetch<{ ok: boolean; catalog: AdminPlanCatalogResponse["catalog"] }>("/plans/catalog", {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  updateUserPlanOverride(
    orgId: string,
    body: {
      onboardingCompleted?: boolean;
      selectedModule?: "voice" | "whatsapp" | "both";
      voiceBillingMode?: "per_minute" | "call_plan";
      voicePlanKey?: string;
      whatsappPlanKey?: string;
      planStatus?: string;
      extendDays?: number;
      customDiscountPercent?: number | null;
      customMonthlyCallLimit?: number | null;
      customFreeNumbers?: number | null;
      customVoicePlanPriceInr?: number | null;
      customWhatsappPlanPriceInr?: number | null;
      notes?: string;
    },
  ) {
    return adminFetch<{ ok: boolean; productProfile: NonNullable<AdminUserDetailResponse["organization"]["productProfile"]>; callsUsedInCycle: number }>(
      `/users/${encodeURIComponent(orgId)}/plan-override`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
  },
  saveVobizMasterConfig(body: {
    authId: string;
    authToken?: string;
    accountMode?: "normal_master" | "partner_api";
    inboundTrunkId?: string;
    outboundTrunkId?: string;
  }) {
    return adminFetch<{ ok: boolean; vobizMaster: AdminPlanCatalogResponse["vobizMaster"] }>("/vobiz/master-config", {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  listVobizKycRequests(status = "all") {
    return adminFetch<{ requests: AdminVobizKycRequest[] }>(
      `/vobiz/kyc-requests?status=${encodeURIComponent(status)}`,
    );
  },
  updateUserKycStatus(
    orgId: string,
    body: { action: "verify" | "reject" | "pending"; verifiedName?: string; notes?: string },
  ) {
    return adminFetch<{ ok: boolean; vobizSubAccount: Record<string, unknown> }>(
      `/users/${encodeURIComponent(orgId)}/kyc`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
  },
  listVobizPool(status = "all") {
    return adminFetch<{ numbers: AdminVobizPoolNumber[] }>(`/vobiz/pool?status=${encodeURIComponent(status)}`);
  },
  syncVobizPool() {
    return adminFetch<{ ok: boolean; totalMasterOwned: number; added: number; updated: number }>("/vobiz/pool/sync", {
      method: "POST",
    });
  },
  browseVobizInventory(params: { country?: string; search?: string; page?: number }) {
    const q = new URLSearchParams();
    if (params.country) q.set("country", params.country);
    if (params.search) q.set("search", params.search);
    if (params.page) q.set("page", String(params.page));
    return adminFetch<{ numbers: Array<{ e164: string; country: string; region?: string; monthly_fee?: number }> }>(
      `/vobiz/inventory?${q.toString()}`,
    );
  },
  buyVobizInventoryToPool(body: { e164: string; monthlyPriceInr?: number; notes?: string }) {
    return adminFetch<{ ok: boolean; number: AdminVobizPoolNumber }>("/vobiz/pool/buy", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  updateVobizPoolNumber(poolNumberId: string, body: { monthlyPriceInr?: number; region?: string; notes?: string }) {
    return adminFetch<{ ok: boolean; number: AdminVobizPoolNumber }>(`/vobiz/pool/${encodeURIComponent(poolNumberId)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },
  releaseVobizPoolNumber(poolNumberId: string) {
    return adminFetch<{ ok: boolean; number: AdminVobizPoolNumber }>(`/vobiz/pool/${encodeURIComponent(poolNumberId)}/release`, {
      method: "POST",
    });
  },
};

export type AdminPermissionDefinition = {
  key: string;
  label: string;
  description: string;
  group: string;
  section?: string;
};

export type AdminRolePreset = {
  id: string;
  label: string;
  description: string;
  permissions: string[];
};

export type AdminTeamMemberRow = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  platformRole: "super_admin" | "admin_team" | "support" | "user";
  isSuperAdmin: boolean;
  adminPermissions: string[];
  adminTeamActive: boolean;
  adminTeamName: string;
  adminTeamLeaderId?: string | null;
  leader?: { id: string; name: string; email: string } | null;
};

export type AdminTeamDirectoryResponse = {
  members: AdminTeamMemberRow[];
  catalog: AdminPermissionDefinition[];
  presets: AdminRolePreset[];
  grantablePermissions: string[];
  isGlobalTeamAdmin: boolean;
};

export function formatMoneyMajor(value: number, currency = "INR") {
  const safeCurrency = (currency || "INR").toUpperCase();
  try {
    return new Intl.NumberFormat(safeCurrency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value || 0);
  } catch {
    return `${safeCurrency} ${(value || 0).toFixed(2)}`;
  }
}

export function formatMoneyMinor(minor: number, currency = "INR") {
  return formatMoneyMajor((minor || 0) / 100, currency);
}

export function convertCurrency(
  amount: number,
  sourceCurrency: string | undefined,
  targetCurrency: DisplayCurrency,
  inrPerUsd = 96.5,
) {
  const rate = Number.isFinite(inrPerUsd) && inrPerUsd > 0 ? inrPerUsd : 96.5;
  const src = (sourceCurrency || "INR").toUpperCase();
  const value = Number(amount) || 0;
  if (src === targetCurrency) return value;
  if (src === "USD" && targetCurrency === "INR") return value * rate;
  if (src === "INR" && targetCurrency === "USD") return value / rate;
  return value;
}

export function formatConverted(
  amount: number,
  sourceCurrency: string | undefined,
  targetCurrency: DisplayCurrency,
  inrPerUsd = 96.5,
) {
  return formatMoneyMajor(
    convertCurrency(amount, sourceCurrency, targetCurrency, inrPerUsd),
    targetCurrency,
  );
}

export function formatConvertedMinor(
  minor: number,
  sourceCurrency: string | undefined,
  targetCurrency: DisplayCurrency,
  inrPerUsd = 96.5,
) {
  return formatConverted((minor || 0) / 100, sourceCurrency, targetCurrency, inrPerUsd);
}

export function formatShortDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));
}

export function formatDateTime(value?: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function downloadTextFile(content: string | Blob, filename: string, mime = "text/html;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
