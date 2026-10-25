import { http } from "@/lib/http";
import JsBarcode from "jsbarcode";
import type { AxiosResponse } from "axios";

type PrintTicket = {
  id: number;
  code: string;
  status: string;
  scan_token: string;
  version: string;
  printed_at: string | null;
  cancel_deadline: string | null;
  snapshot: {
    customer_name: string | null;
    assistant_name: string;
    total_cents: number;
    items: { kind: string; name: string; amount_cents: number; start_time: string; end_time: string }[];
  };
};

// Values from the API are inserted as text nodes, never interpolated into HTML.
export async function openServiceOrderPrint(id: number, popup: Window, signal?: AbortSignal): Promise<void> {
  popup.document.title = `Service ticket ${id}`;
  popup.document.body.textContent = "Loading ticket...";
  try {
    const response = await http.get<{ data: PrintTicket }>(`/service-orders/${id}/print-preview`, { signal });
    if (signal?.aborted || popup.closed) return;
    const ticket = response.data.data;
    const doc = popup.document;
    const style = doc.createElement("style");
    style.textContent = `
      @page { size: auto; margin: 0; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #000; background: #eee; font: 12px Arial, sans-serif; }
      main { width: 80mm; padding: 4mm; margin: 12px auto; background: white; overflow-wrap: anywhere; }
      h1 { text-align: center; font-size: 18px; margin: 4px 0 12px; }
      h2 { font-size: 13px; border-top: 1px dashed #000; padding-top: 10px; }
      p { margin: 7px 0; }
      .item { border-bottom: 1px dotted #aaa; padding: 6px 0; break-inside: avoid; }
      .code { font-family: monospace; font-size: 11px; }
      .controls { max-width: 80mm; margin: 12px auto; padding: 8px; }
      button { padding: 8px 14px; margin-right: 8px; cursor: pointer; }
      .blank { border: 1px solid #000; height: 12mm; }
      @media print { body { background: white; } main { margin: 0; } .controls { display: none; } }
    `;
    doc.head.appendChild(style);
    doc.body.replaceChildren();
    const add = (parent: HTMLElement, tag: string, text: string, className = "") => {
      const node = doc.createElement(tag);
      node.textContent = text;
      node.className = className;
      parent.appendChild(node);
      return node;
    };
    const controls = add(doc.body, "div", "", "controls");
    add(controls, "p", "Choose 80mm paper, 100% scale and disable browser headers/footers. Clicking Print records the first print request even if you cancel the print dialog. Reprints do not reset the 10-minute deadline.");
    add(controls, "p", "Helper and Booth Renter details are not available yet.");
    const print = add(controls, "button", "Print / Save PDF") as HTMLButtonElement;
    print.type = "button";
    const errorText = add(controls, "p", "");
    errorText.setAttribute("role", "alert");
    const main = add(doc.body, "main", "");
    add(main, "h1", "SERVICE ORDER");
    add(main, "p", `Ticket #${ticket.id} · ${ticket.status}`);
    add(main, "p", ticket.code, "code");
    const barcode = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    main.appendChild(barcode);
    JsBarcode(barcode, ticket.scan_token, { format: "CODE128C", width: 1, height: 55, margin: 10, displayValue: false });
    barcode.style.width = "100%";
    barcode.style.height = "20mm";
    barcode.setAttribute("aria-label", "Service ticket barcode");
    add(main, "p", `Customer: ${ticket.snapshot.customer_name || "Guest"}`);
    add(main, "p", `Primary Technician: ${ticket.snapshot.assistant_name}`);
    add(main, "h2", "Services");
    for (const item of ticket.snapshot.items) {
      const row = add(main, "div", "", "item");
      add(row, "p", `${item.kind === "addon" ? "+ " : ""}${item.name}`);
      add(row, "p", `${(item.amount_cents / 100).toFixed(2)}`);
      add(row, "p", `${item.start_time} → ${item.end_time}`);
      const duration = (Date.parse(item.end_time.replace(" ", "T")) - Date.parse(item.start_time.replace(" ", "T"))) / 60000;
      if (Number.isFinite(duration) && duration >= 0) add(row, "p", `Duration: ${duration} min`);
    }
    add(main, "h2", `Estimated total: ${(ticket.snapshot.total_cents / 100).toFixed(2)}`);
    add(main, "h2", "TOTAL SERVICE'S PERFORMED");
    add(main, "div", "", "blank");
    add(main, "p", "Service ticket only — not a payment receipt.");
    const printTime = add(main, "p", ticket.printed_at ? `First print request: ${new Date(ticket.printed_at).toLocaleString()}` : "Not yet requested for print.");
    let requestId: string | null = null;
    print.onclick = async () => {
      if (print.disabled) return;
      print.disabled = true;
      errorText.textContent = "";
      requestId ||= crypto.randomUUID();
      try {
        const result = await http.post<{ request_id: string; version: string }, AxiosResponse<{ data: PrintTicket }>>(
          `/service-orders/${id}/print`, { request_id: requestId, version: ticket.version });
        printTime.textContent = `First print request: ${new Date(result.data.data.printed_at!).toLocaleString()}`;
        requestId = null;
        popup.focus();
        popup.print();
      } catch (e: any) {
        errorText.textContent = e?.response?.data?.message || e?.data?.message || "Unable to print. Please retry or reopen the preview.";
      } finally {
        print.disabled = false;
      }
    };
  } catch (error) {
    if (signal?.aborted) return;
    popup.document.body.textContent = "Unable to load ticket preview.";
    throw error;
  }
}
