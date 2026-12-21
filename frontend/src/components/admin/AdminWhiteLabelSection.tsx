"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  adminApi,
  formatConverted,
  formatConvertedMinor,
  formatDateTime,
  formatMoneyMajor,
  formatShortDate,
  type AdminWhiteLabelOverviewResponse,
  type DisplayCurrency,
} from "@/lib/adminApi";

function VerificationPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
        ok
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-amber-200 bg-amber-50 text-amber-700"
      }`}
    >
      {ok ? "✓" : "!"} {label}
    </span>
  );
}

export function AdminWhiteLabelSection({
  displayCurrency,
  onInspectUser,
  onPreviewPartnerInvoice,
}: {
  displayCurrency: DisplayCurrency;
  onInspectUser: (orgId: string) => void;
  onPreviewPartnerInvoice: (invoiceId: string, invoiceNumber: string) => void;
}) {
  const [data, setData] = useState<AdminWhiteLabelOverviewResponse | null>(null);
  const [expandedPartnerId, setExpandedPartnerId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminApi
      .whiteLabelOverview()
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
          if (res.partners[0]) {
            setExpandedPartnerId((prev) => prev || res.partners[0]!._id);
          }
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load white-label ERP overview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eaeaea] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
            White-Label Operations
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#171717]">
            White-Label Partners, End-Users, Credits &amp; Verification Proofs
          </h2>
          <p className="mt-0.5 text-xs text-[#71717a]">
            Complete breakdown of white-label partners, their end-user workspaces, wallet credits, domain/brand/GST verification, and payment proofs.
          </p>
        </div>
        <Link
          href="/platform-admin/white-label"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white transition hover:bg-[#1d4ed8]"
        >
          Manage Partner Contracts ↗
        </Link>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-[#eaeaea] bg-white" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">White-Label Partners</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">
                {data.summary.totalPartners}
              </strong>
              <p className="mt-1 text-xs text-[#71717a]">
                {data.summary.activePartners} active · {data.summary.onboardingPartners} onboarding · {data.summary.suspendedPartners} suspended
              </p>
            </div>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">White-Label End-Users</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">
                {data.summary.totalEndCustomers}
              </strong>
              <p className="mt-1 text-xs text-[#71717a]">
                {data.summary.activeEndCustomers} active · {data.summary.suspendedEndCustomers} suspended
              </p>
            </div>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Total WL Wallet Credits</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#2563eb]">
                {formatConverted(data.summary.totalWhiteLabelCreditsInr, "INR", displayCurrency, data.inrPerUsd)}
              </strong>
              <p className="mt-1 text-xs text-[#71717a]">
                Partners: {formatConverted(data.summary.totalPartnerWalletCreditsInr, "INR", displayCurrency, data.inrPerUsd)} · Users: {formatConverted(data.summary.totalCustomerWalletCreditsInr, "INR", displayCurrency, data.inrPerUsd)}
              </p>
            </div>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Verified Proofs</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">
                {data.summary.activeDomainsCount} Domains
              </strong>
              <p className="mt-1 text-xs text-[#71717a]">
                {data.summary.publishedBrandsCount} published brands live
              </p>
            </div>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">WL Payment Revenue</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">
                {formatConverted(
                  data.summary.totalPartnerPaidInr +
                    data.summary.customerInvoicesPaidInr +
                    data.summary.rechargeOrdersPaidInr,
                  "INR",
                  displayCurrency,
                  data.inrPerUsd,
                )}
              </strong>
              <p className="mt-1 text-xs text-[#71717a]">
                Partner + Customer + Recharge verified payments
              </p>
            </div>
          </div>

          {/* Partner ERP List */}
          <div className="grid gap-4">
            {data.partners.map((partner) => {
              const expanded = expandedPartnerId === partner._id;
              return (
                <section
                  key={partner._id}
                  className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#171717]">{partner.name}</h3>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          partner.status === "active"
                            ? "bg-emerald-100 text-emerald-700"
                            : partner.status === "suspended" || partner.status === "terminated"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-800"
                        }`}>
                          {partner.status}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          Billing: {partner.billingStatus.replaceAll("_", " ")}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#71717a]">
                        Owner: <strong>{partner.ownerUser?.name || partner.ownerOrgName}</strong> ({partner.ownerUser?.email || partner.slug}) · Approved {formatShortDate(partner.onboarding?.approvedAt || partner.createdAt)}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <VerificationPill ok={partner.proofs.emailVerified} label="Email Verified" />
                        <VerificationPill ok={partner.proofs.twoFactorEnabled} label="2FA Proof" />
                        <VerificationPill ok={partner.proofs.brandsPublished > 0} label={`Brand (${partner.proofs.brandsPublished}/${partner.proofs.brandsTotal})`} />
                        <VerificationPill ok={partner.proofs.domainsActive > 0} label={`Domain DNS/TLS (${partner.proofs.domainsActive}/${partner.proofs.domainsTotal})`} />
                        <VerificationPill ok={Boolean(partner.proofs.taxRegistrationId)} label={partner.proofs.taxRegistrationId ? `${partner.proofs.taxLabel}: ${partner.proofs.taxRegistrationId}` : "No Tax Reg ID"} />
                        <VerificationPill ok={partner.proofs.partnerInvoicesPaid > 0} label={`${partner.proofs.partnerInvoicesPaid} Paid Partner Invoices`} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-right">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Partner Wallet</span>
                        <strong className="text-lg font-extrabold text-[#2563eb]">
                          {partner.wallet
                            ? formatConverted(partner.wallet.balanceCredits, partner.wallet.currency, displayCurrency, data.inrPerUsd)
                            : formatMoneyMajor(0, displayCurrency)}
                        </strong>
                        <span className="block text-[11px] text-[#71717a]">
                          {partner.customersCount} / {partner.limits.customerOrganizations} end-users
                        </span>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectUser(partner.ownerOrgId)}
                          className="rounded-lg border border-[#eaeaea] bg-white px-3 py-1.5 text-xs font-bold text-[#2563eb] hover:bg-[#f4f4f5]"
                        >
                          Manage Wallet / User
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedPartnerId(expanded ? "" : partner._id)}
                          className="rounded-lg bg-[#eff6ff] px-3 py-1.5 text-xs font-bold text-[#2563eb] hover:bg-[#dbeafe]"
                        >
                          {expanded ? "Hide Details ▲" : `Show ${partner.customersCount} Users & Proofs ▼`}
                        </button>
                      </div>
                    </div>
                  </div>

                  {expanded ? (
                    <div className="border-t border-[#eaeaea] bg-[#fafafa] p-5">
                      <div className="grid gap-5">
                        {/* Domains & Proofs */}
                        {partner.proofs.domains.length ? (
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-[#71717a]">
                              Custom Domain &amp; TLS Verification Proofs
                            </h4>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {partner.proofs.domains.map((dom) => (
                                <div key={dom._id} className="rounded-lg border border-[#eaeaea] bg-white px-3 py-2 text-xs">
                                  <strong className="font-mono text-[#171717]">{dom.hostname}</strong>
                                  <span className="ml-2 rounded bg-[#eff6ff] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#2563eb]">
                                    {dom.status} · TLS: {dom.tls?.status || "pending"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {/* Partner Invoices */}
                        {partner.partnerInvoices.length ? (
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-[#71717a]">
                              Partner Invoices ({partner.partnerInvoices.length})
                            </h4>
                            <div className="mt-2 divide-y divide-[#f4f4f5] rounded-xl border border-[#eaeaea] bg-white">
                              {partner.partnerInvoices.map((inv) => (
                                <div key={inv._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
                                  <div>
                                    <strong className="text-[#171717]">{inv.invoiceNumber}</strong>
                                    <span className="ml-2 text-[#71717a]">
                                      {formatShortDate(inv.createdAt)} · {inv.status.toUpperCase()} · {formatConvertedMinor(inv.totalMinor, inv.currency, displayCurrency, data.inrPerUsd)}
                                      {inv.razorpayPaymentId ? ` · Proof: ${inv.razorpayPaymentId}` : ""}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onPreviewPartnerInvoice(inv._id, inv.invoiceNumber)}
                                    className="rounded bg-[#eff6ff] px-2.5 py-1 text-[11px] font-bold text-[#2563eb]"
                                  >
                                    View Tax Invoice
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {/* End-Users Table */}
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#71717a]">
                            End-User Organizations Under {partner.name} ({partner.customers.length})
                          </h4>
                          <div className="mt-2 overflow-x-auto rounded-xl border border-[#eaeaea] bg-white">
                            <table className="w-full min-w-[780px] text-left text-xs">
                              <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                                <tr>
                                  <th className="px-4 py-2.5">Customer &amp; Owner</th>
                                  <th className="px-3 py-2.5">Status</th>
                                  <th className="px-3 py-2.5">Plan</th>
                                  <th className="px-3 py-2.5">Credits</th>
                                  <th className="px-3 py-2.5">Usage</th>
                                  <th className="px-3 py-2.5">Verification &amp; Payment Proof</th>
                                  <th className="px-4 py-2.5 text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#f4f4f5]">
                                {partner.customers.map((c) => (
                                  <tr key={c._id} className="hover:bg-[#fafafa]">
                                    <td className="px-4 py-3">
                                      <strong className="block text-[#171717]">{c.name}</strong>
                                      <span className="text-[11px] text-[#71717a]">{c.owner?.email || c.slug}</span>
                                    </td>
                                    <td className="px-3 py-3">
                                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                        c.lifecycleStatus === "suspended"
                                          ? "bg-rose-100 text-rose-700"
                                          : "bg-emerald-100 text-emerald-700"
                                      }`}>
                                        {c.lifecycleStatus}
                                      </span>
                                    </td>
                                    <td className="px-3 py-3">
                                      <strong className="block text-[#171717]">{c.subscription?.planName || "—"}</strong>
                                      <span className="text-[10px] text-[#71717a]">{c.subscription?.status || "none"}</span>
                                    </td>
                                    <td className="px-3 py-3 font-bold text-[#2563eb]">
                                      {c.wallet ? formatConverted(c.wallet.balanceCredits, c.wallet.currency, displayCurrency, data.inrPerUsd) : formatMoneyMajor(0, displayCurrency)}
                                    </td>
                                    <td className="px-3 py-3 text-[#52525b]">
                                      {c.usage.calls} calls · {c.usage.minutes}m
                                    </td>
                                    <td className="px-3 py-3">
                                      <div className="flex flex-wrap gap-1">
                                        <VerificationPill ok={c.proofs.emailVerified} label="Email" />
                                        <VerificationPill ok={c.proofs.paidInvoicesCount + c.proofs.paidRechargesCount > 0} label={`${c.proofs.paidInvoicesCount + c.proofs.paidRechargesCount} Paid`} />
                                      </div>
                                      {c.proofs.latestPaymentId ? (
                                        <span className="mt-1 block font-mono text-[10px] text-[#71717a]">
                                          {c.proofs.latestPaymentId}
                                        </span>
                                      ) : null}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() => onInspectUser(c._id)}
                                        className="rounded-md border border-[#eaeaea] px-2.5 py-1 font-semibold text-[#2563eb] hover:bg-[#eff6ff]"
                                      >
                                        Inspect
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                                {!partner.customers.length ? (
                                  <tr>
                                    <td colSpan={7} className="px-4 py-6 text-center text-[#71717a]">
                                      This partner has not onboarded any end-users yet.
                                    </td>
                                  </tr>
                                ) : null}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </section>
              );
            })}
            {!data.partners.length ? (
              <div className="rounded-xl border border-[#eaeaea] bg-white p-10 text-center text-sm text-[#71717a]">
                No white-label partners have been created yet.
              </div>
            ) : null}
          </div>

          {/* Recent White-Label Payment Proofs */}
          {data.recentPaymentProofs.length ? (
            <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
              <div className="border-b border-[#eaeaea] px-5 py-4">
                <h3 className="text-sm font-bold text-[#171717]">Recent White-Label Payment Proofs</h3>
                <p className="text-xs text-[#71717a]">Latest partner invoices, retail customer invoices, and wallet recharge receipts</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-xs">
                  <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                    <tr>
                      <th className="px-5 py-3">Invoice / Receipt</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Razorpay Proof ID</th>
                      <th className="px-5 py-3 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f4f4f5]">
                    {data.recentPaymentProofs.map((proof) => (
                      <tr key={`${proof.kind}:${proof._id}`} className="hover:bg-[#fafafa]">
                        <td className="px-5 py-3 font-bold text-[#171717]">{proof.invoiceNumber}</td>
                        <td className="px-4 py-3 capitalize text-[#52525b]">{proof.kind.replaceAll("_", " ")}</td>
                        <td className="px-4 py-3 font-bold text-[#171717]">
                          {formatConvertedMinor(proof.amountMinor, proof.currency, displayCurrency, data.inrPerUsd)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            proof.status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                          }`}>
                            {proof.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#52525b]">
                          {proof.paymentId || "—"}
                        </td>
                        <td className="px-5 py-3 text-right text-[#71717a]">{formatDateTime(proof.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
