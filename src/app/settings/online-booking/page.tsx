import { Metadata } from "next";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import OnlineBookingSettingsForm from "@/components/OnlineBookingSettings";

export const metadata: Metadata = {
  title: "Online booking settings",
  description: "Settings for customer online booking",
};

const SettingOnlineBooking = () => {
  return (
    <DefaultLayout>
      <OnlineBookingSettingsForm />
    </DefaultLayout>
  );
};

export default SettingOnlineBooking;
