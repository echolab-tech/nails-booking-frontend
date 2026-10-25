"use client";

import { FormEvent, useRef, useState } from "react";
import ServiceOrderPrintModal from "@/components/CalendarCustom/ServiceOrderPrintModal";
import ServiceOrderAmounts, { Allocation } from "@/components/CalendarCustom/ServiceOrderAmounts";
import { hasPermission } from "@/lib/staff-access";
import type { AxiosResponse } from "axios";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import { http } from "@/lib/http";
import { useAuth } from "@/providers/AuthProvider";

type Ticket = {
  id: number; code: string; status: string; printed_at: string | null; cancel_deadline: string | null;
  read_only: boolean; source_changed: boolean; source_problem: string | null;
  allocation: Allocation | null; amount_version: string;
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
  const fail = (e: any) => setError(e?.response?.data?.message || e?.data?.message || "Unable to load ticket.");
  const select = (ticket: Ticket) => setTickets(previous => [ticket, ...previous.filter(item => item.id !== ticket.id)]);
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
  const load = async (number = 1) => {
    if (busy) return;
    setBusy(true); setError("");
    try { setPage((await http.get<PrintedPage>(`/service-orders/printed?page=${number}`)).data); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  const open = async (id: number) => {
    if (busy) return;
    setBusy(true); setError("");
    try { select((await http.get<{ data: Ticket }>(`/service-orders/${id}`)).data.data); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  return <DefaultLayout><div className="mx-auto max-w-5xl p-4">
    {auth?.isManager && printId !== null && <ServiceOrderPrintModal key={printId} ticketId={printId} onClose={() => setPrintId(null)} />}
    <h1 className="mb-4 text-2xl font-semibold">Service Orders</h1>
    <p className="mb-3">Scan to view a ticket and enter actual amounts. Viewing or saving amounts does not Pay, Hold or Cancel it.</p>
    <form onSubmit={scan} className="flex gap-2">
      <input ref={input} autoFocus aria-label="Scan service ticket barcode" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" maxLength={40} className="min-w-0 flex-1 rounded border p-2 text-black" placeholder="Focus here and scan barcode" />
      <button disabled={busy} className="rounded bg-primary px-4 py-2 text-white">Open ticket</button>
    </form>
    {error && <p role="alert" className="my-3 text-red">{error}</p>}
    {tickets.map((ticket, index) => <article key={ticket.id} className="my-4 rounded border p-4 text-black" style={{ background: index === 0 ? "#ead2b5" : "#fff" }}>
      <h2 className="font-semibold">Ticket #{ticket.id} · {ticket.status}{index === 0 ? " · Most recently opened" : ""}</h2>
      <p>{ticket.snapshot.customer_name || "Guest"} · {ticket.snapshot.assistant_name}</p>
      {ticket.snapshot.items.map(item => <p key={item.booking_detail_id}>{item.name} — {(item.amount_cents / 100).toFixed(2)}</p>)}
      <p>Estimated total: {(ticket.snapshot.total_cents / 100).toFixed(2)}</p>
      {ticket.allocation && <div><p>Saved actual: ${(ticket.allocation.actual_cents / 100).toFixed(2)} · Primary: ${(ticket.allocation.primary_cents / 100).toFixed(2)} · Helpers total: ${(ticket.allocation.helper_cents / 100).toFixed(2)}</p>{ticket.allocation.helpers.map(helper => <p key={helper.helper_id}>{helper.helper_name}: ${(helper.amount_cents / 100).toFixed(2)}</p>)}</div>}
      {!ticket.read_only && hasPermission(auth?.user ?? null, "service_orders.amounts") && <ServiceOrderAmounts key={`${ticket.id}-${ticket.amount_version}`} ticket={ticket} onSaved={() => open(ticket.id)} />}
      <p>First print request: {ticket.printed_at ? new Date(ticket.printed_at).toLocaleString() : "Not requested"}</p>
      {ticket.cancel_deadline && <p>10-minute deadline: {new Date(ticket.cancel_deadline).toLocaleString()} (Cancel action not implemented yet)</p>}
      {ticket.read_only && <p className="font-semibold">Read only — inactive, paid or appointment changed. {ticket.source_problem}</p>}
      {auth?.isManager && !ticket.read_only && <button type="button" onClick={() => setPrintId(ticket.id)} className="underline">Preview / Print 80mm</button>}
      <button className="ml-4 underline" onClick={() => setTickets(previous => previous.filter(item => item.id !== ticket.id))}>Close view</button>
    </article>)}
    <button disabled={busy} onClick={() => load()} className="my-4 rounded border px-4 py-2">See all printed service orders</button>
    {page && <section aria-label="Printed orders">
      <p>Printed means a print request was recorded, not printer confirmation. Hold grouping will be available when Hold is implemented.</p>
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
