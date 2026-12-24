"use client";

import { useCallback, useEffect, useState } from "react";
import {
  adminApi,
  type AdminPlanCatalogResponse,
  type AdminPlanVoiceItem,
  type AdminPlanWhatsAppItem,
  type AdminVobizKycRequest,
  type AdminVobizPoolNumber,
} from "@/lib/adminApi";

export function AdminPlansSection({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [catalogData, setCatalogData] = useState<AdminPlanCatalogResponse | null>(null);
  const [voicePlans, setVoicePlans] = useState<AdminPlanVoiceItem[]>([]);
  const [whatsappPlans, setWhatsappPlans] = useState<AdminPlanWhatsAppItem[]>([]);
  const [gstRatePercent, setGstRatePercent] = useState(18);
  const [bundleDiscountPercent, setBundleDiscountPercent] = useState(5);
  const [extraNumberInr, setExtraNumberInr] = useState(999);

  const [masterAuthId, setMasterAuthId] = useState("");
  const [masterAuthToken, setMasterAuthToken] = useState("");
  const [vobizAccountMode, setVobizAccountMode] = useState<"normal_master" | "partner_api">("normal_master");
  const [inboundTrunkId, setInboundTrunkId] = useState("");
  const [outboundTrunkId, setOutboundTrunkId] = useState("");

  const [poolNumbers, setPoolNumbers] = useState<AdminVobizPoolNumber[]>([]);
  const [poolFilter, setPoolFilter] = useState("all");
  const [kycRequests, setKycRequests] = useState<AdminVobizKycRequest[]>([]);
  const [kycFilter, setKycFilter] = useState("all");
  const [invSearch, setInvSearch] = useState("");
  const [invCountry, setInvCountry] = useState("IN");
  const [invResults, setInvResults] = useState<Array<{ e164: string; country: string; region?: string; monthly_fee?: number }>>([]);
  const [invBuyPrice, setInvBuyPrice] = useState(999);

  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const applyLoadedData = useCallback(
    (
      cat: AdminPlanCatalogResponse,
      pool: { numbers: AdminVobizPoolNumber[] },
      kycRes: { requests: AdminVobizKycRequest[] },
    ) => {
      setCatalogData(cat);
      setVoicePlans(cat.catalog.voicePlans);
      setWhatsappPlans(cat.catalog.whatsappPlans);
      setGstRatePercent(cat.catalog.gstRatePercent);
      setBundleDiscountPercent(cat.catalog.bundleDiscountPercent);
      setExtraNumberInr(cat.catalog.extraPhoneNumberMonthlyInr);
      setMasterAuthId(cat.vobizMaster.authId || "");
      setVobizAccountMode(cat.vobizMaster.accountMode === "partner_api" ? "partner_api" : "normal_master");
      setInboundTrunkId(cat.vobizMaster.inboundTrunkId || "");
      setOutboundTrunkId(cat.vobizMaster.outboundTrunkId || "");
      setPoolNumbers(pool.numbers);
      setKycRequests(kycRes.requests);
    },
    [],
  );

  const loadAll = useCallback(async () => {
    try {
      const [cat, pool, kycRes] = await Promise.all([
        adminApi.getPlanCatalog(),
        adminApi.listVobizPool(poolFilter),
        adminApi.listVobizKycRequests(kycFilter),
      ]);
      applyLoadedData(cat, pool, kycRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load plans & Vobiz pool.");
    }
  }, [applyLoadedData, poolFilter, kycFilter]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [cat, pool, kycRes] = await Promise.all([
          adminApi.getPlanCatalog(),
          adminApi.listVobizPool(poolFilter),
          adminApi.listVobizKycRequests(kycFilter),
        ]);
        if (cancelled) return;
        applyLoadedData(cat, pool, kycRes);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load plans & Vobiz pool.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyLoadedData, poolFilter, kycFilter]);

  async function saveCatalog() {
    setBusy("catalog");
    setNotice("");
    setError("");
    try {
      const res = await adminApi.updatePlanCatalog({
        gstRatePercent,
        bundleDiscountPercent,
        extraPhoneNumberMonthlyInr: extraNumberInr,
        voicePlans,
        whatsappPlans,
      });
      setVoicePlans(res.catalog.voicePlans);
      setWhatsappPlans(res.catalog.whatsappPlans);
      setNotice("Global Voice & WhatsApp plans saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save plan catalog.");
    } finally {
      setBusy("");
    }
  }

  async function saveMasterCreds() {
    setBusy("master");
    setNotice("");
    setError("");
    try {
      await adminApi.saveVobizMasterConfig({
        authId: masterAuthId.trim(),
        ...(masterAuthToken.trim() ? { authToken: masterAuthToken.trim() } : {}),
        accountMode: vobizAccountMode,
        inboundTrunkId: inboundTrunkId.trim() || undefined,
        outboundTrunkId: outboundTrunkId.trim() || undefined,
      });
      setMasterAuthToken("");
      setNotice("Vobiz Master credentials saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save Master Vobiz credentials.");
    } finally {
      setBusy("");
    }
  }

  async function syncPool() {
    setBusy("sync");
    setNotice("");
    setError("");
    try {
      const res = await adminApi.syncVobizPool();
      setNotice(`Synced ${res.totalMasterOwned} numbers from Vobiz Master (${res.added} new, ${res.updated} updated).`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync Vobiz Master Pool.");
    } finally {
      setBusy("");
    }
  }

  async function searchInventory() {
    setBusy("invSearch");
    setError("");
    try {
      const res = await adminApi.browseVobizInventory({ country: invCountry, search: invSearch.trim() });
      setInvResults(res.numbers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inventory search failed.");
    } finally {
      setBusy("");
    }
  }

  async function buyToPool(e164: string) {
    setBusy(`buy:${e164}`);
    setNotice("");
    setError("");
    try {
      await adminApi.buyVobizInventoryToPool({ e164, monthlyPriceInr: invBuyPrice });
      setNotice(`${e164} purchased into Master Pool.`);
      setInvResults((cur) => cur.filter((x) => x.e164 !== e164));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not purchase number.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Global Pricing & Discount Settings */}
      <section className="rounded-2xl border border-[#eaeaea] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f4f4f5] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#171717]">Global Plan Rules, Pricing &amp; Bundle Discount</h2>
            <p className="text-xs text-[#71717a]">
              Changes apply immediately to new quotes and onboarding checkouts. Override any user individually in Users → Profile.
            </p>
          </div>
          {isSuperAdmin ? (
            <button
              type="button"
              disabled={busy === "catalog"}
              onClick={() => void saveCatalog()}
              className="rounded-lg bg-[#2563eb] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
            >
              {busy === "catalog" ? "Saving..." : "Save Global Catalog"}
            </button>
          ) : null}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">GST Rate (%)</span>
            <input
              type="number"
              min={0}
              max={30}
              value={gstRatePercent}
              onChange={(e) => setGstRatePercent(Number(e.target.value) || 0)}
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-sm font-semibold text-[#171717]"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">Voice + WhatsApp Bundle Discount (%)</span>
            <input
              type="number"
              min={0}
              max={50}
              value={bundleDiscountPercent}
              onChange={(e) => setBundleDiscountPercent(Number(e.target.value) || 0)}
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-sm font-semibold text-[#171717]"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">Default Extra Pool Number (₹ / mo)</span>
            <input
              type="number"
              min={0}
              value={extraNumberInr}
              onChange={(e) => setExtraNumberInr(Number(e.target.value) || 0)}
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-sm font-semibold text-[#171717]"
            />
          </label>
        </div>

        {/* Voice Plans Editor */}
        <h3 className="mt-6 mb-3 text-sm font-bold text-[#171717]">Voice AI Monthly Call Plans</h3>
        <div className="grid gap-4 lg:grid-cols-3">
          {voicePlans.map((vp, idx) => (
            <div key={vp.key} className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-[#eff6ff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1d4ed8]">
                  {vp.key}
                </span>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#52525b]">
                  <input
                    type="checkbox"
                    checked={vp.enabled}
                    onChange={(e) =>
                      setVoicePlans((cur) => cur.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x)))
                    }
                  />
                  Active
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Plan Name</span>
                  <input
                    value={vp.name}
                    onChange={(e) =>
                      setVoicePlans((cur) => cur.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Monthly Price (₹)</span>
                  <input
                    type="number"
                    value={vp.monthlyPriceInr}
                    onChange={(e) =>
                      setVoicePlans((cur) =>
                        cur.map((x, i) => (i === idx ? { ...x, monthlyPriceInr: Number(e.target.value) || 0 } : x)),
                      )
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid col-span-2 gap-1">
                  <span className="text-[#71717a]">Calls / Month Limit (e.g. 1500, 3000, 6000)</span>
                  <input
                    type="number"
                    min={1}
                    value={vp.monthlyCallsLimit}
                    onChange={(e) =>
                      setVoicePlans((cur) =>
                        cur.map((x, i) => (i === idx ? { ...x, monthlyCallsLimit: Number(e.target.value) || 1 } : x)),
                      )
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Free Vobiz Numbers</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={vp.freeNumbersIncluded}
                    onChange={(e) =>
                      setVoicePlans((cur) =>
                        cur.map((x, i) =>
                          i === idx ? { ...x, freeNumbersIncluded: Number(e.target.value) || 0 } : x,
                        ),
                      )
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Badge</span>
                  <input
                    value={vp.badge}
                    onChange={(e) =>
                      setVoicePlans((cur) => cur.map((x, i) => (i === idx ? { ...x, badge: e.target.value } : x)))
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        {/* WhatsApp Plans Editor */}
        <h3 className="mt-6 mb-3 text-sm font-bold text-[#171717]">WhatsApp Automation Monthly Plans</h3>
        <div className="grid gap-4 lg:grid-cols-3">
          {whatsappPlans.map((wp, idx) => (
            <div key={wp.key} className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                  {wp.key}
                </span>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#52525b]">
                  <input
                    type="checkbox"
                    checked={wp.enabled}
                    onChange={(e) =>
                      setWhatsappPlans((cur) =>
                        cur.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x)),
                      )
                    }
                  />
                  Active
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Plan Name</span>
                  <input
                    value={wp.name}
                    onChange={(e) =>
                      setWhatsappPlans((cur) => cur.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Monthly Price (₹)</span>
                  <input
                    type="number"
                    value={wp.monthlyPriceInr}
                    onChange={(e) =>
                      setWhatsappPlans((cur) =>
                        cur.map((x, i) => (i === idx ? { ...x, monthlyPriceInr: Number(e.target.value) || 0 } : x)),
                      )
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Shared Inbox Users</span>
                  <input
                    type="number"
                    value={wp.teamSeats}
                    onChange={(e) =>
                      setWhatsappPlans((cur) =>
                        cur.map((x, i) => (i === idx ? { ...x, teamSeats: Number(e.target.value) || 1 } : x)),
                      )
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-[#71717a]">Broadcast Rate (₹)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={wp.broadcastRateInr}
                    onChange={(e) =>
                      setWhatsappPlans((cur) =>
                        cur.map((x, i) => (i === idx ? { ...x, broadcastRateInr: Number(e.target.value) || 0 } : x)),
                      )
                    }
                    className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Vobiz Master Account & Pool Management */}
      <section className="rounded-2xl border border-[#eaeaea] bg-white p-5 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f4f4f5] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#171717]">Vobiz Master Account &amp; Number Pool</h2>
            <p className="text-xs text-[#71717a]">
              Status:{" "}
              <strong className={catalogData?.vobizMaster.configured ? "text-emerald-700" : "text-amber-700"}>
                {catalogData?.vobizMaster.configured ? `Connected (${catalogData.vobizMaster.source})` : "Not configured"}
              </strong>
            </p>
          </div>
          {isSuperAdmin ? (
            <button
              type="button"
              disabled={busy === "sync"}
              onClick={() => void syncPool()}
              className="rounded-lg border border-[#2563eb] bg-[#eff6ff] px-3.5 py-2 text-xs font-bold text-[#1d4ed8] hover:bg-[#dbeafe] disabled:opacity-50"
            >
              {busy === "sync" ? "Syncing..." : "Sync Master Owned Numbers"}
            </button>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">Vobiz Mode</span>
            <select
              value={vobizAccountMode}
              onChange={(e) => setVobizAccountMode(e.target.value as "normal_master" | "partner_api")}
              className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold text-[#171717]"
            >
              <option value="normal_master">Normal Master (Admin KYC)</option>
              <option value="partner_api">Partner API (Sub-Account KYC)</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">Master Auth ID (MA_...)</span>
            <input
              value={masterAuthId}
              onChange={(e) => setMasterAuthId(e.target.value)}
              placeholder="MA_..."
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs font-mono"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">Master Auth Token (leave blank to keep)</span>
            <input
              type="password"
              value={masterAuthToken}
              onChange={(e) => setMasterAuthToken(e.target.value)}
              placeholder="••••••••"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-semibold text-[#52525b]">Default Inbound Trunk ID</span>
            <input
              value={inboundTrunkId}
              onChange={(e) => setInboundTrunkId(e.target.value)}
              placeholder="Optional"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs font-mono"
            />
          </label>
          <div className="flex items-end">
            {isSuperAdmin ? (
              <button
                type="button"
                disabled={busy === "master"}
                onClick={() => void saveMasterCreds()}
                className="h-9 w-full rounded-lg bg-[#171717] px-4 text-xs font-bold text-white hover:bg-black disabled:opacity-50"
              >
                {busy === "master" ? "Saving..." : "Save Master Credentials"}
              </button>
            ) : null}
          </div>
        </div>

        {/* Buy Inventory into Master Pool */}
        <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4">
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs">
              <span className="font-semibold text-[#52525b]">Country</span>
              <input
                value={invCountry}
                onChange={(e) => setInvCountry(e.target.value.toUpperCase())}
                maxLength={2}
                className="h-8 w-20 rounded border border-[#eaeaea] bg-white px-2 text-xs font-semibold uppercase"
              />
            </label>
            <label className="grid flex-1 gap-1 text-xs min-w-[160px]">
              <span className="font-semibold text-[#52525b]">Search Vobiz Inventory to Stock Master Pool</span>
              <input
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="City, area code or digits..."
                className="h-8 rounded border border-[#eaeaea] bg-white px-2.5 text-xs"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-semibold text-[#52525b]">Pool Price (₹/mo)</span>
              <input
                type="number"
                value={invBuyPrice}
                onChange={(e) => setInvBuyPrice(Number(e.target.value) || 0)}
                className="h-8 w-24 rounded border border-[#eaeaea] bg-white px-2 text-xs font-semibold"
              />
            </label>
            <button
              type="button"
              disabled={busy === "invSearch"}
              onClick={() => void searchInventory()}
              className="h-8 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white hover:bg-[#1d4ed8]"
            >
              Search Inventory
            </button>
          </div>
          {invResults.length > 0 ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {invResults.map((inv) => (
                <div key={inv.e164} className="flex items-center justify-between gap-2 rounded-lg border border-[#eaeaea] bg-white p-2.5 text-xs">
                  <div>
                    <strong className="block font-mono text-[#171717]">{inv.e164}</strong>
                    <span className="text-[11px] text-[#71717a]">{inv.region || inv.country}</span>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => void buyToPool(inv.e164)}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    {busy === `buy:${inv.e164}` ? "..." : "Buy to Pool"}
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Pool Table */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#171717]">Master Pool Numbers ({poolNumbers.length})</h3>
            <select
              value={poolFilter}
              onChange={(e) => setPoolFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="assigned">Assigned</option>
            </select>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#eaeaea]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafafa] text-[11px] uppercase text-[#71717a]">
                <tr>
                  <th className="px-3.5 py-2.5">Number</th>
                  <th className="px-3.5 py-2.5">Region</th>
                  <th className="px-3.5 py-2.5">Monthly Price</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Assigned / Reserved</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f4f4f5]">
                {poolNumbers.map((num) => (
                  <tr key={num._id}>
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-[#171717]">{num.e164}</td>
                    <td className="px-3.5 py-2.5 text-[#52525b]">{num.region || num.country}</td>
                    <td className="px-3.5 py-2.5 font-semibold text-[#171717]">₹{num.monthlyPriceInr}</td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          num.status === "available"
                            ? "bg-emerald-50 text-emerald-700"
                            : num.status === "reserved"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {num.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-[#52525b]">
                      {num.assignedOrgName || num.reservedByOrgName || "—"}
                      {num.isFreePlanNumber ? " (Free Plan)" : ""}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      {isSuperAdmin && num.status === "assigned" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void (async () => {
                              setBusy(`rel:${num._id}`);
                              try {
                                await adminApi.releaseVobizPoolNumber(num._id);
                                setNotice(`${num.e164} released back to pool.`);
                                await loadAll();
                              } catch (err) {
                                setError(err instanceof Error ? err.message : "Could not release number.");
                              } finally {
                                setBusy("");
                              }
                            })()
                          }
                          className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Release
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* User Business Telecom KYC Queue (Works in Normal Master & Partner API Modes) */}
      <section className="rounded-2xl border border-[#eaeaea] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f4f4f5] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#171717]">User Telecom KYC Verification ({kycRequests.length})</h2>
            <p className="text-xs text-[#71717a]">
              Review PAN / GSTIN submitted by customers for number activation in Normal Master mode, or override Partner KYC status.
            </p>
          </div>
          <select
            value={kycFilter}
            onChange={(e) => setKycFilter(e.target.value)}
            className="h-8 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
          >
            <option value="all">All KYC Records</option>
            <option value="pending">Pending Review</option>
            <option value="verified">Verified</option>
            <option value="failed">Rejected</option>
          </select>
        </div>

        {kycRequests.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#71717a]">
            No customer KYC submissions found yet. You can also approve any workspace directly inside Users → Profile.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#eaeaea]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafafa] text-[11px] uppercase text-[#71717a]">
                <tr>
                  <th className="px-3.5 py-2.5">Workspace / Owner</th>
                  <th className="px-3.5 py-2.5">Entity Type</th>
                  <th className="px-3.5 py-2.5">Submitted PAN / Name</th>
                  <th className="px-3.5 py-2.5">GSTIN</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f4f4f5]">
                {kycRequests.map((req) => (
                  <tr key={req.orgId}>
                    <td className="px-3.5 py-2.5">
                      <strong className="block text-[#171717]">{req.orgName}</strong>
                      <span className="text-[11px] text-[#71717a]">{req.ownerEmail || req.orgSlug}</span>
                    </td>
                    <td className="px-3.5 py-2.5 capitalize text-[#52525b]">
                      {req.businessType.replaceAll("_", " ")}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-mono font-semibold text-[#171717]">
                        {req.panMasked || "—"}
                      </span>
                      {req.panVerifiedName ? (
                        <span className="block text-[11px] text-[#52525b]">{req.panVerifiedName}</span>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[#52525b]">
                      {req.gstinOnProfile || req.gstMasked || "—"}
                      {req.gstVerifiedName ? (
                        <span className="block font-sans text-[11px] text-[#71717a]">{req.gstVerifiedName}</span>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          req.kycStatus === "verified" && !req.kycCallsBlocked
                            ? "bg-emerald-50 text-emerald-700"
                            : req.kycStatus === "failed"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {req.kycStatus === "verified" && !req.kycCallsBlocked ? "verified" : req.kycStatus}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      {isSuperAdmin ? (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {req.kycStatus !== "verified" || req.kycCallsBlocked ? (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() =>
                                void (async () => {
                                  setBusy(`kyc:${req.orgId}`);
                                  setNotice("");
                                  setError("");
                                  try {
                                    await adminApi.updateUserKycStatus(req.orgId, { action: "verify" });
                                    setNotice(`Approved telecom KYC for ${req.orgName}.`);
                                    await loadAll();
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : "Could not approve KYC.");
                                  } finally {
                                    setBusy("");
                                  }
                                })()
                              }
                              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {busy === `kyc:${req.orgId}` ? "..." : "Approve KYC"}
                            </button>
                          ) : null}
                          {req.kycStatus !== "failed" ? (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() =>
                                void (async () => {
                                  setBusy(`kyc-rej:${req.orgId}`);
                                  setNotice("");
                                  setError("");
                                  try {
                                    await adminApi.updateUserKycStatus(req.orgId, { action: "reject" });
                                    setNotice(`Rejected / blocked KYC for ${req.orgName}.`);
                                    await loadAll();
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : "Could not reject KYC.");
                                  } finally {
                                    setBusy("");
                                  }
                                })()
                              }
                              className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
