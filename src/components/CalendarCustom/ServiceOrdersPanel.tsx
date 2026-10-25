"use client";

import { useEffect, useState } from "react";
import { http } from "@/lib/http";
import type { AxiosResponse } from "axios";
import ServiceOrderPrintModal from "./ServiceOrderPrintModal";

type Order = {
  id: number;
  code: string;
  status: string;
  source_changed: boolean;
  checked_in_at: string;
  snapshot: {
    customer_name: string | null;
    assistant_name: string;
    total_cents: number;
    items: { booking_detail_id: number; kind: string; name: string; amount_cents: number; start_time: string; end_time: string }[];
  };
};
type OrderData = {
  has_legacy_payment: boolean;
  source_problem: string | null;
  has_unissued_services: boolean;
  orders: Order[];
};

export default function ServiceOrdersPanel({ bookingId, canManage, canPrint, onCheckIn }: {
  bookingId: string;
  canManage: boolean;
  canPrint: boolean;
  onCheckIn: () => void;
}) {
  const [data, setData] = useState<OrderData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [printId, setPrintId] = useState<number | null>(null);
  const printTicket = (id: number) => {
    if (busy || !canPrint) return;
    setPrintId(id);
  };

  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    http.get(`/appointments/${bookingId}/service-orders`).then(response => {
      if (active) setData(response.data.data);
    }).catch(() => {
      if (active) setError("Unable to load service orders. Please reopen the appointment to retry.");
    });
    return () => { active = false; };
  }, [bookingId]);

  const checkIn = async (refresh = false) => {
    if (busy || !canManage) return;
    setBusy(true);
    setError("");
    try {
      const response = await http.post<{ refresh: boolean }, AxiosResponse<{ data: OrderData }>>(
        `/appointments/${bookingId}/check-in`, { refresh },
      );
      setData(response.data.data);
      onCheckIn();
    } catch (e: any) {
      const body = e?.response?.data ?? e?.data;
      setError(body?.errors?.appointment?.[0] || body?.message || "Unable to check in this appointment.");
    } finally {
      setBusy(false);
    }
  };

  return <section className="my-4 rounded border border-stroke p-4" aria-label="Service orders">
    {canPrint && printId !== null && <ServiceOrderPrintModal key={printId} ticketId={printId} onClose={() => setPrintId(null)} />}
    <h3 className="font-semibold">Service orders</h3>
    <p className="text-sm">Created at check-in. These are service tickets, not payment receipts. POS is not available yet. The first Print click records the print-request time; preview alone does not.</p>
    {error && <p role="alert" className="my-2 text-red">{error}</p>}
    {!data && !error && <p>Loading service orders...</p>}
    {data?.has_legacy_payment && <p className="my-2">This appointment has a legacy payment. No new tickets can be created or updated.</p>}
    {data?.source_problem && <p className="my-2 text-red">{data.source_problem}</p>}
    {data && !data.orders.length && <p className="my-2">No service tickets have been issued.</p>}
    {data?.orders.map(order => <article key={order.id} className="my-3 rounded border border-stroke p-3">
      <p className="break-all font-medium">Ticket #{order.id} · {order.status}</p>
      <p className="break-all text-xs">{order.code}</p>
      <p>{order.snapshot.customer_name || "Guest"} · {order.snapshot.assistant_name}</p>
      <p className="text-xs">Check-in: {new Date(order.checked_in_at).toLocaleString()}</p>
      {order.source_changed && <p className="my-2 text-red">Appointment changed since this ticket was created. Review and refresh before use.</p>}
      <ul className="my-2">
        {order.snapshot.items.map(item => <li key={item.booking_detail_id} className="my-1">
          {item.kind === "addon" ? "+ " : ""}{item.name} — {(item.amount_cents / 100).toFixed(2)}
          <div className="text-xs">{item.start_time} → {item.end_time}</div>
        </li>)}
      </ul>
      <p>Estimated total: {(order.snapshot.total_cents / 100).toFixed(2)}</p>
      {canPrint && <button type="button"
        disabled={busy || order.status !== "OPEN" || order.source_changed || !!data.source_problem}
        onClick={() => printTicket(order.id)}
        className="mt-2 rounded bg-primary px-4 py-2 text-white disabled:opacity-50">
        Preview / Print 80mm
      </button>}
    </article>)}
    {canManage && data && !data.has_legacy_payment && <div className="mt-3">
      {!data.orders.length
        ? <button type="button" disabled={busy} onClick={() => checkIn()} className="rounded bg-primary px-4 py-2 text-white disabled:opacity-50">{busy ? "Checking in..." : "Check in & create tickets"}</button>
        : (data.has_unissued_services || data.orders.some(order => order.source_changed)) &&
          <button type="button" disabled={busy} onClick={() => checkIn(true)} className="rounded bg-primary px-4 py-2 text-white disabled:opacity-50">{busy ? "Updating..." : "Refresh tickets from saved appointment"}</button>}
    </div>}
  </section>;
}
