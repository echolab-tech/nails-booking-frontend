"use client";

import { FormEvent, useEffect, useState } from "react";
import { http } from "@/lib/http";

export type Allocation = { actual_cents: number; has_helper: boolean; helpers: { helper_id: number; helper_name: string; amount_cents: number }[]; helper_cents: number; primary_cents: number };
export type AmountTicket = { id: number; amount_version: string; allocation: Allocation | null };
const money = (value: number) => (value / 100).toFixed(2);
const cents = (value: string): number | null => {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(".");
  return Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
};

export default function ServiceOrderAmounts({ ticket, onSaved, onDirty }: { ticket: AmountTicket; onSaved: () => Promise<void>; onDirty?: () => void }) {
  const [actual, setActual] = useState(ticket.allocation ? money(ticket.allocation.actual_cents) : "");
  const [choice, setChoice] = useState(ticket.allocation ? (ticket.allocation.has_helper ? "yes" : "no") : "");
  const [rows, setRows] = useState(() => ticket.allocation?.helpers?.length ? ticket.allocation.helpers.map(h => ({ id: String(h.helper_id), amount: money(h.amount_cents) })) : [{ id: "", amount: "" }]);
  const [helpers, setHelpers] = useState<{ id: number; name: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    http.get<{ data: { id: number; name: string }[] }>(`/service-orders/${ticket.id}/helpers`, { signal: controller.signal })
      .then(result => { setHelpers(result.data.data); setLoaded(true); })
      .catch(() => { if (!controller.signal.aborted) setError("Unable to load helpers. Close and reopen this ticket to retry."); });
    return () => controller.abort();
  }, [ticket.id]);
  const actualCents = cents(actual);
  const helperCents = choice === "no" ? 0 : rows.some(row => cents(row.amount) === null) ? null : rows.reduce((sum, row) => sum + cents(row.amount)!, 0);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || saved) return;
    setError("");
    if (actualCents === null || !choice || helperCents === null || helperCents > actualCents || (choice === "yes" && (!loaded || !rows.length || rows.some(row => !row.id) || new Set(rows.map(row => row.id)).size !== rows.length))) {
      setError("Enter a valid actual amount, choose Helper Yes/No, and keep helper amount within the actual total."); return;
    }
    if (!window.confirm("Save actual service amount and helper allocation? This does not take payment or change the printed price.")) return;
    setBusy(true);
    try {
      await http.put(`/service-orders/${ticket.id}/amounts`, { version: ticket.amount_version, actual_cents: actualCents, has_helper: choice === "yes", helpers: choice === "yes" ? rows.map(row => ({ helper_id: Number(row.id), amount_cents: cents(row.amount) })) : [] });
      setSaved(true);
      await onSaved();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.data?.message || "Unable to save. Reopen the ticket to check the latest amounts before retrying.");
    } finally { setBusy(false); }
  };
  return <form onSubmit={submit} onChange={onDirty} className="my-4 rounded border border-slate-400 bg-white p-3">
    <h3 className="font-semibold">Actual amount & Helper</h3>
    <p className="text-sm">Saved separately from the printed price. No payment is taken here.</p>
    <fieldset disabled={busy || saved} className="space-y-3 disabled:opacity-60">
      <label className="block">Actual amount ($)<input aria-label="Actual amount" inputMode="decimal" value={actual} onChange={e => setActual(e.target.value)} className="ml-2 rounded border p-2" /></label>
      <label className="block">Helper?<select aria-label="Has helper" value={choice} onChange={e => setChoice(e.target.value)} className="ml-2 rounded border p-2"><option value="">Choose Yes / No</option><option value="no">No</option><option value="yes">Yes</option></select></label>
      {choice === "yes" && <>
        {rows.map((row, index) => <div key={index} className="flex flex-wrap items-center gap-2 rounded border p-2">
          <label>Helper {index + 1}<select aria-label={`Helper technician ${index + 1}`} value={row.id} onChange={e => setRows(previous => previous.map((item, i) => i === index ? { ...item, id: e.target.value } : item))} className="ml-2 rounded border p-2"><option value="">Select technician</option>{helpers.map(helper => <option key={helper.id} value={helper.id} disabled={rows.some((item, i) => i !== index && item.id === String(helper.id))}>{helper.name}</option>)}</select></label>
          <label>Amount ($)<input aria-label={`Helper amount ${index + 1}`} inputMode="decimal" value={row.amount} onChange={e => setRows(previous => previous.map((item, i) => i === index ? { ...item, amount: e.target.value } : item))} className="ml-2 w-28 rounded border p-2" /></label>
          <button type="button" aria-label={`Remove helper ${index + 1}`} onClick={() => { onDirty?.(); setRows(previous => previous.filter((_, i) => i !== index)); }} className="underline">Remove</button>
        </div>)}
        <button type="button" disabled={!loaded || rows.length >= helpers.length} onClick={() => { onDirty?.(); setRows(previous => [...previous, { id: "", amount: "" }]); }} className="rounded border px-3 py-2 disabled:opacity-50">Add helper</button>
        <p className="text-sm">Based on the weekly schedule for the service day, not attendance. Primary technician excluded.</p>
        {loaded && !helpers.length && <p>No eligible helpers on this service day.</p>}
      </>}
      {actualCents !== null && helperCents !== null && helperCents <= actualCents && choice && <p>Primary: ${money(actualCents - helperCents)} · Helpers total: ${money(helperCents)} (before payroll percentages)</p>}
      <button className="rounded bg-primary px-4 py-2 text-white">{busy ? "Saving…" : "Save actual amount"}</button>
    </fieldset>
    {saved && <p role="status">Saved. Reopen the ticket to review or edit again.</p>}
    {error && <p role="alert" className="mt-2 text-red">{error}</p>}
  </form>;
}
