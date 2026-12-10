import { getJSON } from "./client";
import type {
  CreatedGroup,
  GroupRegistrationPayload,
  GroupType,
} from "../types/api";

export function listActiveGroupTypes() {
  return getJSON<GroupType[]>("/api/v1/group-types?status=active");
}

export function registerGroup(payload: GroupRegistrationPayload) {
  return getJSON<CreatedGroup>("/api/v1/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export type GroupUpdatePayload = {
  total_members?: number | null;
  male_members?: number | null;
  female_members?: number | null;

  group_name: string; group_type: string;
  registration_date?: string | null; registration_number?: string | null;
  phone_number?: string | null; email?: string | null; status: string;
  is_current: boolean; updated_by: string;
};

export function updateGroup(id: number, payload: GroupUpdatePayload) {
  return getJSON<CreatedGroup>(`/api/v1/groups/${id}`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}

export type GroupPremiumSchedule = {
  payment_frequency: "FULL" | "MONTHLY" | "QUARTERLY" | "SEMI_ANNUALLY" | "ANNUALLY";
  initial_payment_type?: "FULL" | "PARTIAL";
  initial_payment?: {
    amount_received: number;
    payment_date: string;
    payment_method: string;
    receipt_number: string;
    payment_reference: string;
  };
  total_premium_amount: number;
  installments: { due_date: string; amount_due: number; amount_paid?: number }[];
};

export const groupPaymentFrequencyLabels: Record<GroupPremiumSchedule["payment_frequency"], string> = {
  FULL: "One-time",
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  SEMI_ANNUALLY: "Every six months",
  ANNUALLY: "Annually",
};

export function getGroupPremium(enrollmentID: number) {
  return getJSON<GroupPremiumSchedule | null>(`/api/v1/group-enrollments/${enrollmentID}/premium`);
}

export function recordGroupPayment(enrollmentID: number, payment: Record<string, unknown>) {
  return getJSON<void>(`/api/v1/group-enrollments/${enrollmentID}/premium/payments`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payment),
  });
}
