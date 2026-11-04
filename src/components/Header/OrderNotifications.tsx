"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { http } from "@/lib/http";
import { useAuth } from "@/providers/AuthProvider";

type Notice = { id: number; kind: string; created_at: string; payload: { actor: string; tickets: { id: number; customer: string; technician: string; services: string[] }[] } };

export default function OrderNotifications() {
  const auth = useAuth();
  const [rows, setRows] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [error, setError] = useState(false);
  const [sound, setSound] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const seen = useRef<number | null>(null);
  const key = `nails-order-notices-${auth?.user?.id}`;
  useEffect(() => {
    if (!auth?.isManager) return;
    let active = true;
    seen.current = null;
    try { const saved = localStorage.getItem(key); if (saved !== null) seen.current = Number(saved); } catch {}
    const refresh = async () => {
      try {
        const response = await http.get<{ data: Notice[] }>("/service-orders/notices");
        if (!active) return;
        const data = response.data.data;
        const latest = data[0]?.id || 0;
        setRows(data); setError(false);
        if (seen.current !== null && latest > seen.current) {
          setUnread(true);
          const audio = context.current;
          if (audio?.state === "running") {
            const oscillator = audio.createOscillator(); const gain = audio.createGain();
            oscillator.connect(gain); gain.connect(audio.destination);
            oscillator.frequency.value = 880; gain.gain.value = 0.12;
            oscillator.start(); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5); oscillator.stop(audio.currentTime + 0.5);
          }
        }
        seen.current = latest;
        try { localStorage.setItem(key, String(latest)); } catch {}
      } catch { if (active) setError(true); }
    };
    void refresh(); const timer = window.setInterval(refresh, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [auth?.isManager, key]);
  useEffect(() => () => { void context.current?.close(); }, []);
  if (!auth?.isManager) return null;
  return <li className="relative">
    <button className="rounded border px-3 py-2" onClick={() => { setOpen(!open); setUnread(false); }} aria-expanded={open}>Notifications{unread ? " • New" : ""}</button>
    {open && <div className="absolute right-0 z-50 mt-2 max-h-96 w-80 overflow-auto rounded border bg-white p-4 text-black shadow-lg">
      <button className="mb-3 underline" onClick={async () => {
        try { context.current ??= new AudioContext(); if (sound) { await context.current.suspend(); setSound(false); } else { await context.current.resume(); setSound(context.current.state === "running"); } } catch { setSound(false); }
      }}>{sound ? "Mute sound" : "Enable notification sound"}</button>
      <p className="text-sm">Updates every 10 seconds while admin is open.</p>
      {error && <p role="alert">Unable to refresh. Retrying automatically.</p>}
      {!rows.length && <p>No new service-order events.</p>}
      {rows.map(row => <div key={row.id} className="my-3 border-t pt-2">
        <strong>{row.kind === "ALL_HOLD" ? "All selected tickets held — not paid" : "Ticket cancelled"}</strong>
        <p>{row.payload.actor} · {row.created_at}</p>
        {row.payload.tickets.map(ticket => <p key={ticket.id}><Link className="underline" href={`/service-orders?ticket=${ticket.id}`} onClick={() => window.dispatchEvent(new CustomEvent("nails:open-ticket", { detail: ticket.id }))}>#{ticket.id} · {ticket.customer || "Guest"} · {ticket.technician}</Link><br />{ticket.services.join(" + ")}</p>)}
      </div>)}
    </div>}
  </li>;
}
