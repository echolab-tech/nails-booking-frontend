"use client";

import { useEffect, useState } from "react";
import { http } from "@/lib/http";

type Page = { current_page: number; last_page: number; data: {
  id: number; service_order_id: number; actor_name: string; created_at: string;
  snapshot: { customer_name: string; items: { name: string }[] };
}[] };

export default function CancellationInbox() {
  const [page, setPage] = useState<Page | null>(null);
  const [number, setNumber] = useState(1);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const result = await http.get<Page>(`/service-orders/cancellation-notifications?page=${number}`);
        if (active) { setPage(result.data); setError(false); }
      } catch { if (active) setError(true); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [number]);
  return <section className="my-4 rounded border p-4" aria-label="Cancellation notifications">
    <h2 className="font-semibold">Cancellation notifications</h2>
    <p>Refreshes every 30 seconds while this page is open.</p>
    {error && <p role="alert">Unable to refresh cancellation notifications. Retrying automatically.</p>}
    {page?.data.length === 0 && <p>No cancellations.</p>}
    {page?.data.map(item => <p key={item.id} className="my-2">Ticket #{item.service_order_id} · {item.snapshot.customer_name || "Guest"} · Cancelled by {item.actor_name} · {item.created_at}<br />{item.snapshot.items.map(service => service.name).join(" + ")}</p>)}
    {page && <div><button disabled={number <= 1} onClick={() => setNumber(number - 1)} className="mr-3 underline disabled:opacity-50">Previous</button>{page.current_page} / {page.last_page}<button disabled={number >= page.last_page} onClick={() => setNumber(number + 1)} className="ml-3 underline disabled:opacity-50">Next</button></div>}
  </section>;
}
