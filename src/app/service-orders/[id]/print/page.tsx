"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { openServiceOrderPrint } from "@/components/CalendarCustom/ServiceOrderPrint";

export default function ServiceOrderPrintPage({ params }: { params: { id: string } }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    const target = frame.current?.contentWindow;
    if (!target) return;
    if (!/^\d+$/.test(params.id)) { setError("Invalid ticket number."); return; }
    openServiceOrderPrint(Number(params.id), target).catch(e => {
      if (active) setError(e?.response?.data?.message || e?.data?.message || e?.message || "Unable to load ticket.");
    });
    return () => { active = false; };
  }, [params.id]);
  return <div className="bg-white text-black">
    <div className="p-4 print:hidden">
      <Link href="/calendar" className="text-primary underline">Back to Calendar</Link>
      {error && <p role="alert" className="mt-2 text-red">{error}</p>}
    </div>
    <iframe ref={frame} title="80mm service ticket preview" className="w-full border-0" style={{ height: "calc(100vh - 70px)" }} />
  </div>;
}
