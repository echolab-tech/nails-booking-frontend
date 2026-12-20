import { http } from "../lib/http";

// Frame 4 (F4-01): cài đặt Online booking của tiệm
export type OnlineBookingSettings = {
  booking_policy: string | null;
  min_notice_enabled: boolean;
  min_notice_minutes: number;
  guest_verification_enabled: boolean;
  online_card_payment_enabled: boolean;
  deposit_enabled: boolean;
  deposit_single_cents?: number;
  deposit_group_cents?: number;
  processing_fee_bp?: number; // F4-12: % phí xử lý thẻ (300 = 3.00%)
  online_consultation_enabled: boolean;
};

export const getOnlineBookingSettings = async (): Promise<any> => {
  return await http.get<any>("/online-booking-settings");
};

export const updateOnlineBookingSettings = async (
  values: OnlineBookingSettings,
): Promise<any> => {
  return await http.put<any>("/online-booking-settings", values);
};
