"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getCustomerDenialsUnseenCount } from "@/services/customer-denials.service";

/**
 * Frame 4 (F4-03) — báo Manager có khách trả lời "No" ở bước kiểm tra trùng thông tin:
 * hiện số chưa xem + tiếng gõ lớn khi có trường hợp mới. Giữ tới khi Manager bấm "Mark as seen".
 */
const POLL_MS = 20000;

function knock() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.22, 0.44].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.value = 660;
      g.gain.value = 0.25;
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.12);
    });
  } catch {
    /* trình duyệt chặn âm thanh khi chưa tương tác — vẫn hiện số */
  }
}

const CustomerDeniedAlert = () => {
  const [count, setCount] = useState(0);
  const lastId = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await getCustomerDenialsUnseenCount();
        if (!alive) return;
        const c = res?.data?.count ?? 0;
        const id = res?.data?.latest_id ?? 0;
        if (lastId.current !== null && id > lastId.current && c > 0) knock();
        lastId.current = Math.max(lastId.current ?? 0, id);
        setCount(c);
      } catch {
        /* bỏ qua, thử lại lần sau */
      }
    };
    tick();
    const t = setInterval(tick, POLL_MS);
    const onChange = () => tick();
    window.addEventListener("customer-denials-changed", onChange);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("customer-denials-changed", onChange);
    };
  }, []);

  if (count <= 0) return null;
  return (
    <li>
      <Link
        href="/customers/denied"
        title="Customers who answered No to the duplicate information check"
        className="flex items-center gap-2 rounded-full bg-warning px-3 py-1.5 text-sm font-semibold text-white"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75"></span>
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white"></span>
        </span>
        Customer Denied: {count}
      </Link>
    </li>
  );
};

export default CustomerDeniedAlert;
