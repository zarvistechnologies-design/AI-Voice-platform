"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  adminApi,
  downloadTextFile,
  formatConverted,
  formatConvertedMinor,
  formatDateTime,
  formatMoneyMinor,
  type AdminInvoiceRecord,
  type AdminInvoicesListResponse,
  type DisplayCurrency,
} from "@/lib/adminApi";

export function AdminInvoicesSection({
  displayCurrency,
  isSuperAdmin = true,
  onOpenRecordPayment,
  onPreviewInvoice,
  onInspectUser,
}: {
  displayCurrency: DisplayCurrency;
  isSuperAdmin?: boolean;
  onOpenRecordPayment?: () => void;
  onPreviewInvoice: (orgId: string, invoiceId: string, invoiceNumber: string) => void;
  onInspectUser: (orgId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [gstOnly, setGstOnly] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminInvoicesListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminApi
      .invoices({
        page,
        limit: 30,
        q: search,
        status,
        gstOnly,
        from,
        to,
      })
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load invoices.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, gstOnly, page, search, status, to]);

  async function handleExportCsv() {
    setExporting(true);
    setError("");
    try {
      const blob = await adminApi.exportGstCsv({ q: search, status, gstOnly, from, to });
      downloadTextFile(blob, `vozon-gst-invoices-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export GST CSV.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadHtml(inv: AdminInvoiceRecord) {
    try {
      const html = await adminApi.fetchInvoiceHtml(inv.orgIdStr || inv.orgId, inv._id);
      const safeName = (inv.invoiceNumber || inv._id).replace(/[^a-zA-Z0-9._-]/g, "-");
      downloadTextFile(html, `${safeName}.html`, "text/html;charset=utf-8");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download invoice.");
    }
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(query.trim());
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eaeaea] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
            GST &amp; Tax Invoices
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#171717]">
            All Customer Tax Invoices (Exact User View)
          </h2>
          <p className="mt-0.5 text-xs text-[#71717a]">
            Download or print the exact same GST tax invoice shown to customers after payment, or export GSTR-1 CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && onOpenRecordPayment ? (
            <button
              type="button"
              onClick={onOpenRecordPayment}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#2563eb] bg-[#eff6ff] px-4 text-xs font-bold text-[#1d4ed8] transition hover:bg-[#dbeafe]"
            >
              + Record Bank / UPI Payment
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            disabled={exporting || !data?.invoices.length}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1d4ed8] disabled:opacity-45"
          >
            {exporting ? "Exporting CSV…" : "Export GST Filing CSV"}
          </button>
        </div>
      </div>

      {data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Matching Invoices</p>
            <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">{data.summary.totalInvoices}</strong>
            <p className="mt-1 text-xs text-[#71717a]">{data.summary.paidCount} paid · {data.summary.b2bCount} B2B (GSTIN) · {data.summary.b2cCount} B2C</p>
          </div>
          <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Taxable Subtotal</p>
            <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">{formatConverted(data.summary.subtotalInr, "INR", displayCurrency, data.inrPerUsd)}</strong>
            <p className="mt-1 text-xs text-[#71717a]">Before GST across filtered invoices</p>
          </div>
          <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Total GST Collected</p>
            <strong className="mt-1.5 block text-2xl font-extrabold text-[#2563eb]">{formatConverted(data.summary.taxInr, "INR", displayCurrency, data.inrPerUsd)}</strong>
            <p className="mt-1 text-xs text-[#71717a]">Ready for GST return reconciliation</p>
          </div>
          <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Gross Invoice Total</p>
            <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">{formatConverted(data.summary.totalInr, "INR", displayCurrency, data.inrPerUsd)}</strong>
            <p className="mt-1 text-xs text-[#71717a]">Taxable value + GST included</p>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSearch} className="grid gap-3 rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs lg:grid-cols-[minmax(0,1.4fr)_140px_145px_145px_auto_auto]">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search invoice #, customer name, email, GSTIN, or Razorpay payment ID"
          className="h-10 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
        />
        <select
          aria-label="Invoice status"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="h-10 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold text-[#52525b]"
        >
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="open">Open</option>
          <option value="failed">Failed</option>
        </select>
        <input
          aria-label="From date"
          type="date"
          value={from}
          onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          className="h-10 rounded-lg border border-[#eaeaea] px-2.5 text-xs text-[#52525b]"
        />
        <input
          aria-label="To date"
          type="date"
          value={to}
          onChange={(e) => { setTo(e.target.value); setPage(1); }}
          className="h-10 rounded-lg border border-[#eaeaea] px-2.5 text-xs text-[#52525b]"
        />
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#eaeaea] px-3 text-xs font-semibold text-[#52525b]">
          <input
            type="checkbox"
            checked={gstOnly}
            onChange={(e) => { setGstOnly(e.target.checked); setPage(1); }}
            className="size-4 accent-[#2563eb]"
          />
          <span>GSTIN only</span>
        </label>
        <button
          type="submit"
          className="h-10 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white transition hover:bg-[#1d4ed8]"
        >
          Filter
        </button>
      </form>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
              <tr>
                <th className="px-5 py-3.5">Invoice #</th>
                <th className="px-4 py-3.5">Customer / Workspace</th>
                <th className="px-4 py-3.5">Customer GSTIN</th>
                <th className="px-4 py-3.5">Taxable</th>
                <th className="px-4 py-3.5">GST</th>
                <th className="px-4 py-3.5">Total Paid</th>
                <th className="px-4 py-3.5">Status &amp; Payment ID</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f4f5]">
              {loading && !data ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[#71717a]">Loading invoices…</td>
                </tr>
              ) : data?.invoices.length ? (
                data.invoices.map((inv) => {
                  const currency = (inv.currency || "INR").toUpperCase();
                  const totalMinor = inv.amountPaid || inv.amountDue || 0;
                  const subtotalMinor = inv.subtotalMinor ?? Math.max(0, totalMinor - (inv.taxMinor ?? 0));
                  const taxMinor = inv.taxMinor ?? 0;
                  const orgTarget = inv.orgIdStr || inv.orgId;
                  return (
                    <tr key={inv._id} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3.5">
                        <strong className="block font-bold text-[#171717]">{inv.invoiceNumber || inv._id.slice(-10)}</strong>
                        <span className="text-[11px] text-[#71717a]">{formatDateTime(inv.createdAt)}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onInspectUser(orgTarget)}
                          className="text-left font-bold text-[#2563eb] hover:underline"
                        >
                          {inv.customerName || inv.orgName || "Customer"}
                        </button>
                        <span className="block text-[11px] text-[#71717a]">{inv.customerEmail || inv.orgSlug || "—"}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        {inv.effectiveGstin ? (
                          <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                            {inv.effectiveGstin}
                          </span>
                        ) : (
                          <span className="text-[#a1a1aa]">No GSTIN</span>
                        )}
                        {inv.effectiveState ? (
                          <span className="mt-0.5 block text-[10px] text-[#71717a]">{inv.effectiveState}</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#52525b]">
                        {formatConvertedMinor(subtotalMinor, currency, displayCurrency, data.inrPerUsd)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#52525b]">
                        {formatConvertedMinor(taxMinor, currency, displayCurrency, data.inrPerUsd)}
                        {inv.taxRateBps ? (
                          <span className="block text-[10px] text-[#71717a]">({(inv.taxRateBps / 100).toFixed(0)}%)</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-[#171717]">
                        {formatConvertedMinor(totalMinor, currency, displayCurrency, data.inrPerUsd)}
                        {currency !== displayCurrency ? (
                          <span className="block text-[10px] font-normal text-[#71717a]">
                            Orig: {formatMoneyMinor(totalMinor, currency)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          inv.status?.toLowerCase() === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}>
                          {inv.status || "paid"}
                        </span>
                        <span className="mt-0.5 block font-mono text-[10px] text-[#71717a]">
                          {inv.razorpayPaymentId || (inv.paymentReference ? `${inv.paymentMethod || "Offline"}: ${inv.paymentReference}` : inv.provider || "internal")}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(orgTarget, inv._id, inv.invoiceNumber || inv._id)}
                            className="rounded-md bg-[#eff6ff] px-2.5 py-1.5 text-[11px] font-bold text-[#2563eb] transition hover:bg-[#dbeafe]"
                          >
                            View / Print PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDownloadHtml(inv)}
                            className="rounded-md border border-[#eaeaea] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#52525b] transition hover:bg-[#f4f4f5]"
                          >
                            Download
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[#71717a]">
                    No invoices matched your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {data && data.total > data.limit ? (
          <div className="flex items-center justify-between border-t border-[#eaeaea] px-5 py-3 text-xs">
            <span className="text-[#71717a]">
              Page {data.page} · Total {data.total} invoices
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-[#eaeaea] px-3 py-1 font-semibold text-[#52525b] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page * data.limit >= data.total}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-md border border-[#eaeaea] px-3 py-1 font-semibold text-[#52525b] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
