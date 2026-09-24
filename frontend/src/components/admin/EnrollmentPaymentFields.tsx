import "./EnrollmentPaymentFields.css";
import { useEffect, useState } from "react";
import { InlineNotification, Select, SelectItem, TextInput } from "@carbon/react";
import { getEnrollmentPremium } from "../../api/resources";

function localNow() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function enrollmentPayment(data: FormData) {
  const value = (key: string) => String(data.get(`payment_${key}`) ?? "").trim();
  const amount = value("amount");
  const dependants = Number(value("dependants"));
  if (!Number.isInteger(dependants) || dependants < 0) throw new Error("Enter a non-negative whole number of dependants.");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount)) throw new Error("Enter a valid payment amount with at most two decimal places.");
  return { dependants_covered: dependants, receipt_number: value("receipt"), payment_reference: value("reference"), payment_date: value("date"), payment_amount: amount, payment_method: value("method"), paid_by: value("payer") };
}

export function EnrollmentPaymentFields({ policyID, payer = "" }: { policyID: string; payer?: string }) {
  const [dependants, setDependants] = useState("0");
  const [maxDependants, setMaxDependants] = useState<number | undefined>();
  const [amount, setAmount] = useState("");
  const [premium, setPremium] = useState<number | undefined>();
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    setAmount(""); setPremium(undefined); setDependants("0"); setMaxDependants(undefined); setError("");
    if (policyID) getEnrollmentPremium(Number(policyID)).then((item) => {
      if (cancelled) return;
      const price = item.premiums[0]?.premium_amount;
      if (price === undefined) { setError("This package has no active premium."); return; }
      setMaxDependants(item.premiums[0].max_dependants);
      setPremium(Number(price)); setAmount(Number(price).toFixed(2));
    }).catch((cause: Error) => { if (!cancelled) setError(cause.message); });
    return () => { cancelled = true; };
  }, [policyID]);
  const dependantCount = Number(dependants);
  const dependantError = dependants !== "" && (!Number.isInteger(dependantCount) || dependantCount < 0)
    ? "Enter a non-negative whole number of dependants."
    : maxDependants !== undefined && dependantCount > maxDependants
      ? `This package covers a maximum of ${maxDependants} dependants.`
      : "";
  const total = premium === undefined ? undefined : Math.round(premium * 100) * (1 + (Number(dependants) || 0)) / 100;
  function changeDependants(value: string) {
    setDependants(value);
    if (premium !== undefined) setAmount((Math.round(premium * 100) * (1 + (Number(value) || 0)) / 100).toFixed(2));
  }
  return <div style={{ gridColumn: "1 / -1" }}>
    {error && <InlineNotification kind="error" title="Could not load premium" subtitle={error} hideCloseButton />}
    <div className="member-section-grid enrollment-payment-grid">
      <TextInput size="sm" id="payment-dependants" name="payment_dependants" labelText="Number of dependants to cover" type="number" min="0" max={maxDependants} step="1" invalid={Boolean(dependantError)} invalidText={dependantError} value={dependants} onChange={(event) => changeDependants(event.target.value)} helperText={maxDependants === undefined ? "Enter 0 for individual coverage." : `Enter 0 for individual coverage. Package maximum: ${maxDependants}.`} required />
      <TextInput size="sm" id="payment-total-premium" labelText="Total payable (UGX)" value={total === undefined ? "" : total.toFixed(2)} readOnly helperText="Package premium × (1 principal + number of dependants)." />
      <Select size="sm" id="payment-method" name="payment_method" labelText="Payment method" defaultValue="" required>
        <SelectItem value="" text="Select payment method" /><SelectItem value="CASH" text="Cash" /><SelectItem value="MOBILE_MONEY" text="Mobile money" /><SelectItem value="BANK_TRANSFER" text="Bank transfer" /><SelectItem value="CARD" text="Card" /><SelectItem value="CHEQUE" text="Cheque" />
      </Select>
      <TextInput size="sm" id="payment-receipt" name="payment_receipt" labelText="Receipt number" maxLength={255} required />
      <TextInput size="sm" id="payment-reference" name="payment_reference" labelText="Payment reference (optional)" maxLength={255} />
      <TextInput size="sm" id="payment-date" name="payment_date" labelText="Payment date" type="datetime-local" defaultValue={localNow()} required />
      <TextInput size="sm" id="payment-amount" name="payment_amount" labelText="Payment amount (UGX)" type="number" min="0" max={total} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} helperText={premium === undefined ? "Select a package to load its premium." : `Base premium: UGX ${premium.toLocaleString()}. Total due: UGX ${total?.toLocaleString()}. Partial payment is allowed.`} required />

      <TextInput size="sm" id="payment-payer" name="payment_payer" labelText="Paid by" defaultValue={payer} maxLength={255} required />
    </div>
  </div>;
}
