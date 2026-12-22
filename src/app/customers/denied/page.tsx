import { Metadata } from "next";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import CustomerDeniedList from "@/components/CustomerDenied";

export const metadata: Metadata = {
  title: "Customer Denied",
  description: "Customers who answered No to the duplicate information check",
};

const CustomerDeniedPage = () => {
  return (
    <DefaultLayout>
      <CustomerDeniedList />
    </DefaultLayout>
  );
};

export default CustomerDeniedPage;
