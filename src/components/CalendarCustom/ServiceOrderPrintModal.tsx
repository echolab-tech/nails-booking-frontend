"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { openServiceOrderPrint } from "./ServiceOrderPrint";

export default function ServiceOrderPrintModal({ ticketId, onClose }: {
  ticketId: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [error, setError] = useState("");
  const close = () => { dialog.current?.close(); };

  useEffect(() => {
    const controller = new AbortController();
    const modal = dialog.current;
    const target = frame.current?.contentWindow;
    setError("");
    modal?.showModal();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); modal?.close(); }
    };
    target?.addEventListener("keydown", escape);
    if (target) openServiceOrderPrint(ticketId, target, controller.signal).catch(e => {
      if (!controller.signal.aborted) setError(e?.response?.data?.message || e?.data?.message || e?.message || "Unable to load ticket.");
    });
    return () => { controller.abort(); target?.removeEventListener("keydown", escape); };
  }, [ticketId]);

  return createPortal(<dialog ref={dialog} aria-labelledby="ticket-preview-title"
    onClose={onClose}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }}
    className="m-auto rounded-lg bg-white p-0 text-black shadow-xl backdrop:bg-black/60"
    style={{ width: "min(640px, 96vw)", height: "90vh", maxHeight: "90dvh" }}>
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <h2 id="ticket-preview-title" className="font-semibold">Ticket #{ticketId} · Preview / Print 80mm</h2>
        <button autoFocus type="button" onClick={close} aria-label="Close ticket preview" className="rounded border px-3 py-1">Close</button>
      </header>
      {error && <p role="alert" className="px-4 py-2 text-red">{error}</p>}
      <iframe ref={frame} title="80mm service ticket preview" className="min-h-0 w-full flex-1 border-0" />
    </div>
  </dialog>, document.body);
}
