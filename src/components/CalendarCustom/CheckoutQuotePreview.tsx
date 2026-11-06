"use client";

import { useEffect, useState } from "react";
import type { AxiosResponse } from "axios";
import { http } from "@/lib/http";
import { hasPermission } from "@/lib/staff-access";
import { useAuth } from "@/providers/AuthProvider";

type ReadyTicket = {
  id: number;
  status: string;
  source_valid: boolean;
  amount_version: string;
  allocation: { actual_cents: number; primary_cents: number; helper_cents: number } | null;
  snapshot: { customer_name: string | null; assistant_name: string };
};

type QuoteLine = {
  ticket_id: number;
  customer_name: string | null;
  assistant_name: string;
  services: string[];
  estimated_cents: number;
  actual_cents: number;
  discount_cents: number;
  taxable_cents: number;
  tax_cents: number;
  line_total_cents: number;
};

type QuoteData = {
  currency: string;
  company_id: number;
  rule_version: number;
  tax_enabled: boolean;
  tax_rate_bps: number;
  tax_rate_percent: string;
  lines: QuoteLine[];
  service_gross_cents: number;
  discount_cents: number;
  taxable_base_cents: number;
  tax_cents: number;
  processing_fee_cents: number;
  amount_before_tip_cents: number;
  tip_cents: number;
  total_due_cents: number;
  quote_version: string;
};

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default function CheckoutQuotePreview({ tickets }: { tickets: ReadyTicket[] }) {
  const auth = useAuth();
  const canQuote = hasPermission(auth?.user ?? null, "checkout.quote");
  const canConfigure = hasPermission(auth?.user ?? null, "checkout.settings");

  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxPercent, setTaxPercent] = useState("0.00");
  const [ruleVersion, setRuleVersion] = useState(0);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsErr, setSettingsErr] = useState("");

  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteErr, setQuoteErr] = useState("");

  const readyTickets = tickets.filter(t => t.status === "READY_TO_PAY" && t.source_valid);
  const readySignature = readyTickets.map(t => `${t.id}:${t.amount_version}`).join("|");

  const loadSettings = async () => {
    if (!canQuote && !canConfigure) return;
    try {
      const res = await http.get<{ data: { tax_enabled: boolean; tax_rate_percent: string; rule_version: number } }>("/service-orders/checkout-settings");
      setTaxEnabled(res.data.data.tax_enabled);
      setTaxPercent(res.data.data.tax_rate_percent);
      setRuleVersion(res.data.data.rule_version);
    } catch {}
  };

  useEffect(() => {
    void loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canQuote, canConfigure]);

  useEffect(() => {
    if (!canQuote || !readyTickets.length) {
      setQuote(null);
      setQuoteErr("");
      return;
    }
    let active = true;
    const fetchQuote = async () => {
      setLoadingQuote(true);
      setQuoteErr("");
      try {
        const res = await http.post<{ ticket_ids: number[] }, AxiosResponse<{ data: QuoteData }>>("/service-orders/quote", {
          ticket_ids: readyTickets.map(t => t.id),
        });
        if (!active) return;
        setQuote(res.data.data);
      } catch (e: any) {
        if (!active) return;
        setQuote(null);
        setQuoteErr(e?.response?.data?.message || e?.data?.message || "Unable to calculate checkout quote.");
      } finally {
        if (active) setLoadingQuote(false);
      }
    };
    void fetchQuote();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canQuote, readySignature, ruleVersion]);

  const saveTaxSettings = async () => {
    if (savingSettings) return;
    setSavingSettings(true);
    setSettingsErr("");
    setSettingsMsg("");
    try {
      const res = await http.put<any, AxiosResponse<{ data: { tax_enabled: boolean; tax_rate_percent: string; rule_version: number } }>>(
        "/service-orders/checkout-settings",
        { tax_enabled: taxEnabled, tax_rate_percent: taxPercent.trim() || "0" }
      );
      setTaxEnabled(res.data.data.tax_enabled);
      setTaxPercent(res.data.data.tax_rate_percent);
      setRuleVersion(res.data.data.rule_version);
      setSettingsMsg(`Saved tax settings (Rule v${res.data.data.rule_version}).`);
      if (canQuote && readyTickets.length) {
        const quoteRes = await http.post<{ ticket_ids: number[] }, AxiosResponse<{ data: QuoteData }>>("/service-orders/quote", {
          ticket_ids: readyTickets.map(t => t.id),
        });
        setQuote(quoteRes.data.data);
      }
    } catch (e: any) {
      setSettingsErr(e?.response?.data?.message || e?.data?.message || "Unable to save tax settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  if (!canQuote && !canConfigure) return null;

  return (
    <section aria-label="Checkout formula and quote preview" className="my-4 rounded border bg-white p-4 text-black">
      {canConfigure && (
        <div className="mb-4 rounded border p-3">
          <h2 className="font-semibold">Salon Tax Configuration (USD · Nearest $0.01)</h2>
          <p className="text-sm">Optional state sales tax. Activate to apply tax percentage on checkout quotes, or deactivate for 0% tax.</p>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={taxEnabled}
                onChange={e => setTaxEnabled(e.target.checked)}
                aria-label="Enable sales tax"
              />
              <span>Activate Sales Tax</span>
            </label>
            <label className="flex items-center gap-2">
              <span>Tax rate (%)</span>
              <input
                type="text"
                aria-label="Tax rate percentage"
                disabled={!taxEnabled || savingSettings}
                value={taxPercent}
                onChange={e => setTaxPercent(e.target.value)}
                className="w-24 rounded border p-1 text-black disabled:opacity-50"
                placeholder="0.00"
              />
            </label>
            <button
              type="button"
              disabled={savingSettings}
              onClick={saveTaxSettings}
              className="rounded bg-primary px-3 py-1 text-white"
            >
              Save tax setting
            </button>
          </div>
          {settingsErr && <p role="alert" className="mt-2 text-red">{settingsErr}</p>}
          {settingsMsg && <p role="status" className="mt-2 text-sm">{settingsMsg}</p>}
        </div>
      )}

      {!!readyTickets.length && canQuote && (
        <div>
          <h2 className="font-semibold">Checkout Quote Preview (Ready to pay tickets in view)</h2>
          <p className="text-sm">
            Server-calculated in USD cents (nearest $0.01). Preview only — no payment is collected in this step.
          </p>
          {loadingQuote && <p className="my-2 text-sm">Calculating quote...</p>}
          {quoteErr && <p role="alert" className="my-2 text-red">{quoteErr}</p>}
          {quote && (
            <div className="mt-3">
              <div className="mb-3 space-y-1 border-b pb-2 text-sm">
                {quote.lines.map(line => (
                  <div key={line.ticket_id} className="flex justify-between">
                    <span>
                      Ticket #{line.ticket_id} · {line.customer_name || "Guest"} ({line.assistant_name}) — {line.services.join(" + ")}
                    </span>
                    <span className="font-medium">{fmt(line.actual_cents)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Service Subtotal (Actual Amount):</span>
                  <span>{fmt(quote.service_gross_cents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cash Discount (configured in FT-11):</span>
                  <span>-{fmt(quote.discount_cents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Sales Tax ({quote.tax_enabled ? `Active · ${quote.tax_rate_percent}%` : "Inactive · 0%"}):
                  </span>
                  <span>{fmt(quote.tax_cents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Card Processing Fee (configured in FT-11):</span>
                  <span>{fmt(quote.processing_fee_cents)}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span>Amount Before Tip:</span>
                  <span>{fmt(quote.amount_before_tip_cents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tip (entered in FT-12):</span>
                  <span>{fmt(quote.tip_cents)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <span>Total Due ({quote.currency}):</span>
                  <span>{fmt(quote.total_due_cents)}</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-gray-600">
                Rule v{quote.rule_version} · Quote hash {quote.quote_version.slice(0, 12)}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
