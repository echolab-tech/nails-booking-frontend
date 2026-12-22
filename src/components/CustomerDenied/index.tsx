"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import {
  getCustomerDenials,
  markAllCustomerDenialsSeen,
  markCustomerDenialSeen,
} from "@/services/customer-denials.service";

/**
 * Frame 4 (F4-03) — Customer Denied: khách trả lời "No" ở câu
 * "Is this information belong to you?" → 2 hồ sơ đặt song song để Manager kiểm tra.
 */
type Person = {
  id: number;
  name: string | null;
  phone: string | null;
  email: string | null;
  exists: boolean;
  is_guest?: boolean;
};
type Row = {
  id: number;
  answered_at: string | null;
  matched_on: string[];
  owner_notified: boolean;
  seen: boolean;
  new_customer: Person;
  matched_customer: Person;
};

const MATCH_LABEL: Record<string, string> = { phone: "Phone", email: "Email", name: "Full name" };

const PersonBox = ({ title, p, on }: { title: string; p: Person; on: string[] }) => (
  <div className="flex-1 rounded-lg border border-stroke p-4 dark:border-strokedark">
    <p className="mb-2 text-sm font-semibold uppercase text-body">{title}</p>
    <p className={`font-semibold text-black dark:text-white ${on.includes("name") ? "underline decoration-warning decoration-2" : ""}`}>
      {p.name || "-"}
    </p>
    <p className={on.includes("phone") ? "font-semibold text-warning" : ""}>{p.phone || "-"}</p>
    <p className={on.includes("email") ? "font-semibold text-warning" : ""}>{p.email || "-"}</p>
    {p.exists ? (
      <Link href={`/customers/detail/${p.id}`} className="mt-2 inline-block text-sm text-primary underline">
        Open customer
      </Link>
    ) : (
      <p className="mt-2 text-sm text-body">(record removed)</p>
    )}
  </div>
);

const CustomerDeniedList = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const res = await getCustomerDenials(p);
      setRows(res?.data?.data || []);
      setLast(res?.data?.last_page || 1);
    } catch {
      toast.error("Could not load the Customer Denied list.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page);
  }, [page, load]);

  const seen = async (id: number) => {
    await markCustomerDenialSeen(id);
    setRows((r) => r.map((x) => (x.id === id ? { ...x, seen: true } : x)));
    window.dispatchEvent(new Event("customer-denials-changed"));
  };
  const seenAll = async () => {
    await markAllCustomerDenialsSeen();
    setRows((r) => r.map((x) => ({ ...x, seen: true })));
    window.dispatchEvent(new Event("customer-denials-changed"));
  };

  return (
    <div className="mx-auto max-w-270">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-black dark:text-white">Customer Denied</h2>
        {rows.some((r) => !r.seen) && (
          <button onClick={seenAll} className="rounded bg-primary px-4 py-2 text-sm font-medium text-white">
            Mark all as seen
          </button>
        )}
      </div>
      <p className="mb-6 text-body">
        Online customers who answered <b>No</b> to &quot;Is this information belong to you?&quot;. The new information
        (left) was not linked to the existing customer (right). The existing customer was sent a message to check
        their account.
      </p>
      {loading ? (
        <p>Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-body">Nothing here.</p>
      ) : (
        rows.map((r) => (
          <div
            key={r.id}
            className={`mb-4 rounded-xl border bg-white p-4 dark:bg-boxdark ${
              r.seen ? "border-stroke dark:border-strokedark" : "border-warning"
            }`}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {r.answered_at ? new Date(r.answered_at).toLocaleString() : ""} · Matched on:{" "}
                <b>{r.matched_on.map((m) => MATCH_LABEL[m] || m).join(", ")}</b>
                {r.owner_notified ? " · Message sent to existing customer" : ""}
              </span>
              {r.seen ? (
                <span className="text-body">Seen</span>
              ) : (
                <button onClick={() => seen(r.id)} className="rounded border border-primary px-3 py-1 text-primary">
                  Mark as seen
                </button>
              )}
            </div>
            <div className="flex flex-col gap-3 md:flex-row">
              <PersonBox
                title={`New information${r.new_customer.is_guest ? " (guest)" : " (new account)"}`}
                p={r.new_customer}
                on={r.matched_on}
              />
              <PersonBox title="Existing customer" p={r.matched_customer} on={r.matched_on} />
            </div>
          </div>
        ))
      )}
      {last > 1 && (
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border px-3 py-1 disabled:opacity-50">
            Previous
          </button>
          <span className="px-2 py-1">
            {page} / {last}
          </span>
          <button disabled={page >= last} onClick={() => setPage(page + 1)} className="rounded border px-3 py-1 disabled:opacity-50">
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default CustomerDeniedList;
