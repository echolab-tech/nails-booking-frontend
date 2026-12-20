"use client";

import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import ToggleSwitch from "@/components/Service/NewFormService/ToggleSwitch";
import {
  getOnlineBookingSettings,
  updateOnlineBookingSettings,
  OnlineBookingSettings,
} from "@/services/online-booking-settings.service";

/**
 * Frame 4 (F4-01) — Manager cài đặt Online booking (trang khách tự đặt lịch).
 * Tiền cọc $30 / $60 nhóm đang cố định (DEC-F4-03), chỉ hiển thị, chưa cho sửa.
 */
type SwitchKey =
  | "min_notice_enabled"
  | "guest_verification_enabled"
  | "online_card_payment_enabled"
  | "deposit_enabled"
  | "online_consultation_enabled";

const money = (cents?: number) =>
  cents == null ? "-" : `$${(cents / 100).toFixed(2)}`;

const Row = ({
  title,
  desc,
  children,
}: {
  title: string;
  desc: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="flex items-start justify-between gap-6 border-b border-stroke py-4 last:border-b-0 dark:border-strokedark">
    <div>
      <p className="font-semibold text-black dark:text-white">{title}</p>
      <p className="text-sm text-body">{desc}</p>
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

const OnlineBookingSettingsForm = () => {
  const [form, setForm] = useState<OnlineBookingSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feeText, setFeeText] = useState("0");

  useEffect(() => {
    (async () => {
      try {
        const res = await getOnlineBookingSettings();
        setForm(res?.data?.data);
        setFeeText(((res?.data?.data?.processing_fee_bp ?? 0) / 100).toString());
      } catch (e) {
        setError("Could not load the online booking settings.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p>Loading...</p>;
  if (!form) return <p className="text-danger">{error}</p>;

  const toggle = (key: SwitchKey) => () =>
    setForm({ ...form, [key]: !form[key] });

  const minutesInvalid =
    !Number.isInteger(form.min_notice_minutes) || form.min_notice_minutes < 0;

  // F4-12: phí xử lý thẻ (%), 0 – 10, tối đa 2 số lẻ
  const feeBp = Math.round(Number(feeText) * 100);
  const feeInvalid = feeText.trim() === "" || !/^\d+(\.\d{1,2})?$/.test(feeText.trim()) || feeBp > 1000;

  const save = async () => {
    if (feeInvalid) {
      toast.error("Please enter the processing fee as a percent from 0 to 10 (for example 3 or 3.5).");
      return;
    }
    if (minutesInvalid) {
      toast.error("Please enter the minimum notice in whole minutes (0 or more).");
      return;
    }
    setSaving(true);
    try {
      const res = await updateOnlineBookingSettings({
        booking_policy: form.booking_policy ?? "",
        min_notice_enabled: form.min_notice_enabled,
        min_notice_minutes: form.min_notice_minutes,
        guest_verification_enabled: form.guest_verification_enabled,
        online_card_payment_enabled: form.online_card_payment_enabled,
        deposit_enabled: form.deposit_enabled,
        online_consultation_enabled: form.online_consultation_enabled,
        processing_fee_bp: feeBp,
      });
      setForm(res?.data?.data);
      toast.success("Online booking settings saved.");
    } catch (e: any) {
      const msg =
        e?.response?.data?.message || "Could not save. Please try again.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-270">
      <h2 className="mb-2 text-2xl font-semibold text-black dark:text-white">
        Online booking
      </h2>
      <p className="mb-6 text-body">
        Settings for the page where customers book their own appointments
        online.
      </p>

      <div className="mb-6 rounded-xl border border-stroke bg-white p-6 dark:border-strokedark dark:bg-boxdark">
        <p className="mb-1 font-semibold text-black dark:text-white">
          Booking policy
        </p>
        <p className="mb-3 text-sm text-body">
          Customers must read and tick &quot;I agreed to the terms and
          conditions&quot; before they can book.
        </p>
        <textarea
          rows={12}
          value={form.booking_policy ?? ""}
          onChange={(e) => setForm({ ...form, booking_policy: e.target.value })}
          className="w-full rounded border-[1.5px] border-stroke bg-transparent px-4 py-3 text-black outline-none focus:border-primary dark:border-form-strokedark dark:bg-form-input dark:text-white"
        />
      </div>

      <div className="mb-6 rounded-xl border border-stroke bg-white px-6 dark:border-strokedark dark:bg-boxdark">
        <Row
          title="Minimum notice for cancellation"
          desc={
            <>
              When ON: a customer who cancels less than this many minutes
              before the start time is charged $30 and their name turns
              orange. When OFF: no $30 charge, but the name still turns
              orange.
            </>
          }
        >
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              step={5}
              value={Number.isNaN(form.min_notice_minutes) ? "" : form.min_notice_minutes}
              onChange={(e) =>
                setForm({ ...form, min_notice_minutes: parseInt(e.target.value, 10) })
              }
              className={`w-24 rounded border-[1.5px] px-3 py-2 text-black outline-none dark:bg-form-input dark:text-white ${
                minutesInvalid ? "border-danger" : "border-stroke focus:border-primary"
              }`}
            />
            <span className="text-sm text-body">minutes</span>
            <ToggleSwitch
              name="min_notice_enabled"
              value={form.min_notice_enabled}
              handleChange={toggle("min_notice_enabled")}
            />
          </div>
        </Row>
        <Row
          title="Verification code for guests"
          desc="Customers who book without an account get a 5-digit code by text or email to confirm their booking."
        >
          <ToggleSwitch
            name="guest_verification_enabled"
            value={form.guest_verification_enabled}
            handleChange={toggle("guest_verification_enabled")}
          />
        </Row>
        <Row
          title="Online credit card payment"
          desc="Allow customers to pay online with a credit card."
        >
          <ToggleSwitch
            name="online_card_payment_enabled"
            value={form.online_card_payment_enabled}
            handleChange={toggle("online_card_payment_enabled")}
          />
        </Row>
        <Row
          title="Booking deposit"
          desc={
            <>
              Orange customers pay a deposit when booking online:{" "}
              {money(form.deposit_single_cents)} for one person,{" "}
              {money(form.deposit_group_cents)} for a group (processing fee
              shown separately). Only works when Online credit card payment
              is also ON.
            </>
          }
        >
          <ToggleSwitch
            name="deposit_enabled"
            value={form.deposit_enabled}
            handleChange={toggle("deposit_enabled")}
          />
        </Row>
        <Row
          title="Processing fee for the online deposit"
          desc="Card processing fee the customer pays on top of the deposit (shown separately). Please check your state rules about card fees."
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              aria-label="Processing fee percent"
              className={`w-20 rounded border px-3 py-2 text-right outline-none dark:bg-form-input ${feeInvalid ? "border-danger" : "border-stroke"}`}
              value={feeText}
              onChange={(e) => setFeeText(e.target.value)}
            />
            <span className="text-sm text-body">%</span>
          </div>
        </Row>
        <Row
          title="Online consultation form"
          desc="For services that need a consultation: show the online consultation form instead of asking the customer to book an in-person consultation."
        >
          <ToggleSwitch
            name="online_consultation_enabled"
            value={form.online_consultation_enabled}
            handleChange={toggle("online_consultation_enabled")}
          />
        </Row>
      </div>

      {form.deposit_enabled && !form.online_card_payment_enabled && (
        <p className="mb-4 rounded bg-warning bg-opacity-10 px-4 py-3 text-sm text-warning">
          The deposit is ON but Online credit card payment is OFF, so no
          deposit will be collected.
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="rounded bg-primary px-6 py-2.5 font-medium text-white hover:bg-opacity-90 disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  );
};

export default OnlineBookingSettingsForm;
