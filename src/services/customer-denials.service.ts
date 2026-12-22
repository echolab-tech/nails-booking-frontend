import { http } from "../lib/http";

// Frame 4 (F4-03): danh sách "Customer Denied"
export const getCustomerDenials = async (page = 1, unseen = false): Promise<any> => {
  return await http.get<any>(`/customer-denials?page=${page}${unseen ? "&unseen=1" : ""}`);
};

export const getCustomerDenialsUnseenCount = async (): Promise<any> => {
  return await http.get<any>("/customer-denials/unseen-count");
};

export const markCustomerDenialSeen = async (id: number): Promise<any> => {
  return await http.post<any>(`/customer-denials/${id}/seen`);
};

export const markAllCustomerDenialsSeen = async (): Promise<any> => {
  return await http.post<any>("/customer-denials/seen-all");
};
