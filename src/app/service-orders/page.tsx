"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ServiceOrderPrintModal from "@/components/CalendarCustom/ServiceOrderPrintModal";
import CancellationInbox from "@/components/CalendarCustom/CancellationInbox";
import ServiceOrderAmounts, { Allocation } from "@/components/CalendarCustom/ServiceOrderAmounts";
import CheckoutQuotePreview from "@/components/CalendarCustom/CheckoutQuotePreview";
import { hasPermission } from "@/lib/staff-access";
import type { AxiosResponse } from "axios";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import { http } from "@/lib/http";
import { useAuth } from "@/providers/AuthProvider";

type Ticket = {
  id: number; code: string; status: string; printed_at: string | null; cancel_deadline: string | null;
  read_only: boolean; source_changed: boolean; source_problem: string | null;
  allocation: Allocation | null; amount_version: string;
  source_valid: boolean; held_at: string | null; held_by: number | null;
  service_completed_at: string | null;
  cancel_in_window: boolean; cancel_scan_proof?: string;
  snapshot: { customer_name: string | null; assistant_name: string; total_cents: number;
    items: { booking_detail_id: number; name: string; amount_cents: number }[] };
};
type PrintedPage = { data: Ticket[]; current_page: number; last_page: number };

export default function ServiceOrdersPage() {
  const auth = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [token, setToken] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [page, setPage] = useState<PrintedPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [printId, setPrintId] = useState<number | null>(null);
  const [listKind, setListKind] = useState("printed");
  const [choices, setChoices] = useState<Record<number, string>>({});
  const [dirty, setDirty] = useState<Record<number, boolean>>({});
  const [notice, setNotice] = useState("");
  const pending = useRef<{ signature: string; request_id: string } | null>(null);
  useEffect(() => {
    const openFromUrl = (id: string | null) => { if (id && /^\d+$/.test(id)) void open(Number(id)); };
    openFromUrl(new URLSearchParams(window.location.search).get("ticket"));
    const onOpen = (event: Event) => openFromUrl(String((event as CustomEvent).detail || ""));
    window.addEventListener("nails:open-ticket", onOpen);
    return () => window.removeEventListener("nails:open-ticket", onOpen);
    // Only open the linked ticket into the working set; never reset existing tickets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const cancelRequests = useRef<Record<number, { version: string; id: string }>>({});
  const cancelTicket = async (ticket: Ticket) => {
    if (busy || !window.confirm(`Cancel ticket #${ticket.id}?\n${ticket.snapshot.items.map(item => item.name).join("\n")}\nOnly these services will be removed from Calendar. Other tickets remain unchanged.`)) return;
    setBusy(true); setError(""); setNotice("");
    if (cancelRequests.current[ticket.id]?.version !== ticket.amount_version) cancelRequests.current[ticket.id] = { version: ticket.amount_version, id: crypto.randomUUID() };
    try {
      const result = await http.post<any, AxiosResponse<{ data: Ticket }>>(`/service-orders/${ticket.id}/cancel`, { request_id: cancelRequests.current[ticket.id].id, version: ticket.amount_version, scan_proof: ticket.cancel_scan_proof });
      select(result.data.data); setPage(null);
      setNotice(`Ticket #${ticket.id} cancelled. Its services were removed from Calendar and the cancellation was recorded for Manager.`);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const fail = (e: any) => setError(e?.response?.data?.message || e?.data?.message || "Unable to load ticket.");
  const select = (ticket: Ticket) => { setTickets(previous => [ticket, ...previous.filter(item => item.id !== ticket.id)]); setDirty(previous => ({ ...previous, [ticket.id]: false })); setChoices(previous => ({ ...previous, [ticket.id]: "" })); };
  const scan = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!/^\d{40}$/.test(token.trim())) { setError("Scan a valid service ticket barcode."); return; }
    setBusy(true);
    try {
      const result = await http.post<{ token: string }, AxiosResponse<{ data: Ticket }>>("/service-orders/lookup", { token: token.trim() });
      select(result.data.data); setToken("");
    } catch (e) { fail(e); }
    finally { setBusy(false); input.current?.focus(); }
  };
  const load = async (number = 1, kind = listKind) => {
    if (busy) return;
    setBusy(true); setError("");
    try { setPage((await http.get<PrintedPage>(kind === "printed" ? `/service-orders/printed?page=${number}` : `/service-orders/queue?state=${kind}&page=${number}`)).data); setListKind(kind); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  const open = async (id: number) => {
    if (busy) return;
    setBusy(true); setError("");
    try { select((await http.get<{ data: Ticket }>(`/service-orders/${id}`)).data.data); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  const decide = async (items: { id: number; version: string; action: string }[]) => {
    if (busy) return;
    if (items.some(item => dirty[item.id])) { setError("Save your amount changes before choosing Pay/Hold."); return; }
    setBusy(true); setError(""); setNotice("");
    const signature = JSON.stringify(items);
    if (pending.current?.signature !== signature) pending.current = { signature, request_id: crypto.randomUUID() };
    try {
      const result = await http.post<any, AxiosResponse<{ data: { orders: Ticket[] } }>>("/service-orders/decisions", { request_id: pending.current.request_id, items });
      result.data.data.orders.forEach(select); setPage(null); pending.current = null;
      setNotice("Decisions saved. Pay/Hold marks these services finished and releases their remaining time. Other appointments and blocked time still apply. Ready to pay is NOT paid.");
      if (items.every(item => item.action === "hold")) { setTickets(previous => previous.filter(ticket => !items.some(item => item.id === ticket.id))); input.current?.focus(); }
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const openTickets = tickets.filter(ticket => ticket.status === "OPEN" && ticket.source_valid);
  const submitDecisions = () => {
    if (openTickets.some(ticket => !choices[ticket.id] || !ticket.allocation || dirty[ticket.id])) { setError("Save amounts and choose Pay now or Hold off for every open ticket in this working set."); return; }
    void decide(openTickets.map(ticket => ({ id: ticket.id, version: ticket.amount_version, action: choices[ticket.id] })));
  };
  return <DefaultLayout><div className="mx-auto max-w-5xl p-4">
    {auth?.isManager && printId !== null && <ServiceOrderPrintModal key={printId} ticketId={printId} onClose={() => setPrintId(null)} />}
    <h1 className="mb-4 text-2xl font-semibold">Service Orders</h1>
    {hasPermission(auth?.user, "service_orders.cancel_notifications") && <CancellationInbox />}
    <p className="mb-3">Scan to view a ticket and enter actual amounts. Viewing or saving amounts does not Pay, Hold or Cancel it.</p>
    <form onSubmit={scan} className="flex gap-2">
      <input ref={input} autoFocus aria-label="Scan service ticket barcode" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" maxLength={40} className="min-w-0 flex-1 rounded border p-2 text-black" placeholder="Focus here and scan barcode" />
      <button disabled={busy} className="rounded bg-primary px-4 py-2 text-white">Open ticket</button>
    </form>
    {error && <p role="alert" className="my-3 text-red">{error}</p>}
    {notice && <p role="status" className="my-3">{notice}</p>}
    {tickets.map((ticket, index) => <article key={ticket.id} className="my-4 rounded border p-4 text-black" style={{ background: index === 0 ? "#ead2b5" : "#fff" }}>
      <h2 className="font-semibold">Ticket #{ticket.id} · {ticket.status}{index === 0 ? " · Most recently opened" : ""}</h2>
      <p>{ticket.snapshot.customer_name || "Guest"} · {ticket.snapshot.assistant_name}</p>
      {ticket.snapshot.items.map(item => <p key={item.booking_detail_id}>{item.name} — {(item.amount_cents / 100).toFixed(2)}</p>)}
      <p>Estimated total: {(ticket.snapshot.total_cents / 100).toFixed(2)}</p>
      {ticket.service_completed_at && <p>Service finished: {ticket.service_completed_at}. Reopening this ticket only reopens amount editing.</p>}
      {ticket.allocation && <div><p>Saved actual: ${(ticket.allocation.actual_cents / 100).toFixed(2)} · Primary: ${(ticket.allocation.primary_cents / 100).toFixed(2)} · Helpers total: ${(ticket.allocation.helper_cents / 100).toFixed(2)}</p>{ticket.allocation.helpers.map(helper => <p key={helper.helper_id}>{helper.helper_name}: ${(helper.amount_cents / 100).toFixed(2)}</p>)}</div>}
      {!ticket.read_only && hasPermission(auth?.user ?? null, "service_orders.amounts") && <ServiceOrderAmounts key={`${ticket.id}-${ticket.amount_version}`} ticket={ticket} onDirty={() => setDirty(previous => ({ ...previous, [ticket.id]: true }))} onSaved={() => open(ticket.id)} />}
      {ticket.status === "OPEN" && ticket.source_valid && hasPermission(auth?.user, "service_orders.decide") && <label className="my-3 block">Decision for ticket #{ticket.id}<select disabled={busy} value={choices[ticket.id] || ""} onChange={e => setChoices(previous => ({ ...previous, [ticket.id]: e.target.value }))} className="ml-2 rounded border p-2"><option value="">Choose action</option><option value="pay">Pay now — prepare payment</option><option value="hold">Hold off</option></select></label>}
      {ticket.status === "HELD" && <p>On hold since {ticket.held_at || "—"} · Staff #{ticket.held_by}. No automatic expiry.</p>}
      {ticket.status === "HELD" && ticket.source_valid && hasPermission(auth?.user, "service_orders.resume_hold") && <button disabled={busy} className="my-3 rounded border p-2" onClick={() => decide([{ id: ticket.id, version: ticket.amount_version, action: "resume" }])}>Resume held ticket</button>}
      {ticket.status === "READY_TO_PAY" && <p>Prepared for payment, NOT paid. Payment collection will be implemented in the next checkout steps.</p>}
      {ticket.status === "READY_TO_PAY" && ticket.source_valid && hasPermission(auth?.user, "service_orders.decide") && <button disabled={busy} className="my-3 rounded border p-2" onClick={() => decide([{ id: ticket.id, version: ticket.amount_version, action: "release" }])}>Return to editing (no payment taken)</button>}
      <p>First print request: {ticket.printed_at ? new Date(ticket.printed_at).toLocaleString() : "Not requested"}</p>
      {ticket.cancel_deadline && <p>10-minute deadline: {new Date(ticket.cancel_deadline).toLocaleString()}</p>}
      {ticket.source_valid && (hasPermission(auth?.user, "service_orders.cancel_override") || (index === 0 && ticket.status === "OPEN" && ticket.cancel_in_window && ticket.cancel_scan_proof && hasPermission(auth?.user, "service_orders.cancel"))) && <button disabled={busy} onClick={() => cancelTicket(ticket)} className="my-3 rounded border border-red p-2 text-red">Cancel this ticket</button>}
      {ticket.status === "CANCELLED" && <p className="font-semibold">Cancelled — ticket history is preserved. Other tickets are unchanged.</p>}
      {ticket.read_only && <p className="font-semibold">Amounts locked — held, prepared for payment, inactive, paid or appointment changed. {ticket.source_problem}</p>}
      {auth?.isManager && !ticket.read_only && <button type="button" onClick={() => setPrintId(ticket.id)} className="underline">Preview / Print 80mm</button>}
      <button className="ml-4 underline" onClick={() => setTickets(previous => previous.filter(item => item.id !== ticket.id))}>Close view</button>
    </article>)}
    {!!openTickets.length && hasPermission(auth?.user, "service_orders.decide") && <div className="my-4 rounded border p-4"><p>Selected Pay total: ${(openTickets.filter(ticket => choices[ticket.id] === "pay").reduce((sum, ticket) => sum + (ticket.allocation?.actual_cents || 0), 0) / 100).toFixed(2)}</p><p>Every open ticket above needs a decision. Browsing the list below does not select tickets or change their state.</p><button disabled={busy} onClick={submitDecisions} className="mt-2 rounded bg-primary p-2 text-white">Apply Pay / Hold decisions</button></div>}
    <CheckoutQuotePreview tickets={tickets} />
    <button disabled={busy} onClick={() => load(1, "printed")} className="my-4 rounded border px-4 py-2">See all printed service orders</button>
    <button disabled={busy} onClick={() => load(1, "HELD")} className="m-2 rounded border px-4 py-2">Held orders</button>
    <button disabled={busy} onClick={() => load(1, "READY_TO_PAY")} className="m-2 rounded border px-4 py-2">Ready to pay orders</button>
    {page && <section aria-label="Printed orders">
      <p>{listKind === "printed" ? "Printed means a print request, not printer confirmation." : listKind === "HELD" ? "Held orders — viewing does not resume a ticket." : "Prepared orders — not paid."}</p>
      {!page.data.length && <p>No printed orders.</p>}
      {page.data.map(ticket => <button disabled={busy} key={ticket.id} onClick={() => open(ticket.id)} className="my-2 block w-full rounded border p-3 text-left">
        #{ticket.id} · {ticket.snapshot.customer_name || "Guest"} · {ticket.snapshot.assistant_name} · {ticket.status}{ticket.read_only ? " · Read only" : ""} · {new Date(ticket.printed_at!).toLocaleString()}
      </button>)}
      <button disabled={busy || page.current_page <= 1} onClick={() => load(page.current_page - 1)} className="mr-4 underline disabled:opacity-50">Previous</button>
      <span>{page.current_page} / {page.last_page}</span>
      <button disabled={busy || page.current_page >= page.last_page} onClick={() => load(page.current_page + 1)} className="ml-4 underline disabled:opacity-50">Next</button>
      <button onClick={() => setPage(null)} className="ml-4 underline">Close list</button>
    </section>}
  </div></DefaultLayout>;
}
