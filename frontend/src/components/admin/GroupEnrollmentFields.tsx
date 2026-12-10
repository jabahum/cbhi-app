import { InlineNotification, Select, SelectItem, TextInput } from "@carbon/react";
import { useEffect, useId, useState } from "react";
import { getEnrollmentPremium, listEnrollmentPolicies, type PackageDetails, type PolicyRecord } from "../../api/resources";
import type { GroupEnrollmentInput } from "../../types/api";
import { formatNumber } from "../../utils/numberFormat";
import { FormattedNumberInput } from "../layout/FormattedNumberInput";

const serviceTypes = ["OPD", "IPD"] as const;

export function readGroupEnrollment(data: FormData): GroupEnrollmentInput | undefined {
  const value = (name: string) => String(data.get(name) ?? "").trim();
  const policy = value("group_policy_id");
  if (!policy) return undefined;
  const enrollment: GroupEnrollmentInput = {
    policy_id: Number(policy),
    start_date: String(data.get("group_enrollment_start")),
    end_date: String(data.get("group_enrollment_end")),
    copayments: serviceTypes.flatMap((service_type) => {
      const amount = String(data.get(`group_copayment_${service_type}`) ?? "");
      return amount === "" ? [] : [{ service_type, copayment_amount: Number(amount) }];
    }),
  };
  const frequency = value("group_payment_frequency");
  if (frequency) {
    const quote = value("group_premium_quote");
    if (!quote) throw new Error("A package premium must be available for the selected start date.");
    const paymentType = value("group_payment_type");
    const paid = paymentType === "FULL" ? quote : value("group_amount_paid");
    enrollment.premium = {
      payment_frequency: frequency,
      payment_type: paymentType || undefined,
      quoted_amount: quote,
      initial_payment: paymentType ? {
        amount_received: Number(paid).toFixed(2),
        payment_date: value("group_payment_date"),
        payment_method: value("group_payment_method"),
        receipt_number: value("group_payment_receipt"),
        payment_reference: value("group_payment_reference"),
      } : undefined,
    };
  }
  return enrollment;
}

export function GroupEnrollmentFields() {
  const id = useId();
  const [packages, setPackages] = useState<PolicyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [startDate, setStartDate] = useState("");
  const [frequency, setFrequency] = useState("");
  const [premiumResult, setPremiumResult] = useState<{ policy: string; premiums?: PackageDetails["premiums"]; error?: string }>();


  useEffect(() => {
    let active = true;
    listEnrollmentPolicies()
      .then((items) => { if (active) setPackages(items); })
      .catch((cause: Error) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    getEnrollmentPremium(Number(selected))
      .then(({ premiums }) => { if (active) setPremiumResult({ policy: selected, premiums }); })
      .catch((cause: Error) => { if (active) setPremiumResult({ policy: selected, error: cause.message }); });
    return () => { active = false; };
  }, [selected]);

  const currentPremium = premiumResult?.policy === selected ? premiumResult : undefined;
  const premiums = currentPremium?.premiums;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Kampala", year: "numeric", month: "2-digit", day: "2-digit" }).format();
  const premiumDate = startDate || today;
  const amount = premiums?.find((rate) => rate.effective_date <= premiumDate && (!rate.expiry_date || rate.expiry_date >= premiumDate))?.premium_amount;
  const quote = typeof amount === "number" && amount > 0 ? amount.toFixed(2) : "";
  const missingQuote = Boolean(frequency && startDate && premiums && !quote);
  const policy = packages.find((item) => String(item.id) === selected);
  const earliest = policy?.effective_date?.slice(0, 10);
  const latest = policy?.expiry_date?.slice(0, 10);
  const latestStart = latest && latest < today ? latest : today;

  return <div className="member-section-grid">
    {error && <InlineNotification className="member-section-notification" kind="error" title="Could not load packages" subtitle={error} lowContrast hideCloseButton />}
    <Select size="sm" id={`${id}-package`} name="group_policy_id" labelText="Package" value={selected} onChange={(event) => {
      setSelected(event.target.value);
      setFrequency("");
      setPremiumResult(undefined);
      if (!event.target.value) setStartDate("");
    }} disabled={loading}>
      <SelectItem value="" text={loading ? "Loading packages…" : "Select package"} />
      {packages.map((item) => <SelectItem key={item.id} value={String(item.id)} text={item.name} />)}
    </Select>
    <input type="hidden" name="group_premium_quote" value={quote} />
    <TextInput size="sm" id={`${id}-premium`} labelText="Premium (UGX)" value={quote ? formatNumber(Number(quote)) : ""} readOnly
      invalid={missingQuote} invalidText="This package has no positive premium for the selected start date."
      placeholder={!selected ? "Select a package" : !currentPremium ? "Loading premium…" : "No premium available"} />
    <TextInput size="sm" id={`${id}-start`} name="group_enrollment_start" labelText="Start date" type="date" min={earliest} max={latestStart} value={startDate} onChange={(event) => setStartDate(event.target.value)} disabled={!selected} required={Boolean(selected)} />
    <TextInput key={`${selected}-end`} size="sm" id={`${id}-end`} name="group_enrollment_end" labelText="End date" type="date" min={earliest} max={latest} disabled={!selected} required={Boolean(selected)} />
    {serviceTypes.map((type) => (
      <FormattedNumberInput key={`${selected}-${type}`} size="sm" id={`${id}-${type}`} name={`group_copayment_${type}`}
        labelText={`${type} copayment (UGX)`} maxDigits={10} disabled={!selected} />
    ))}
    {currentPremium?.error && <InlineNotification className="member-section-notification" kind="error" title="Could not load package premium" subtitle={currentPremium.error} lowContrast hideCloseButton />}
    <GroupEnrollmentPaymentFields key={selected} policyID={selected} quote={quote} frequency={frequency} setFrequency={setFrequency} />
  </div>;
}

function GroupEnrollmentPaymentFields({ policyID, quote, frequency, setFrequency }: {
  policyID: string; quote: string; frequency: string; setFrequency: (value: string) => void;
}) {
  const id = useId();
  const [paid, setPaid] = useState("");
  const [paymentType, setPaymentType] = useState("");
  const today = new Date();
  const paymentDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const partialLimit = quote ? (Math.round(Number(quote) * 100) - 1) / 100 : undefined;

  return <>
    <Select size="sm" id={`${id}-frequency`} name="group_payment_frequency" labelText="Group payment frequency (optional)" value={frequency} disabled={!policyID}
      onChange={(event) => {
        setFrequency(event.target.value);
        if (!event.target.value) {
          setPaid("");
          setPaymentType("");
        }
      }}
      helperText={frequency && frequency !== "FULL" ? "Installments are scheduled from the enrollment start date." : undefined}>
      <SelectItem value="" text="No group payment" />
      <SelectItem value="FULL" text="One-time" />
      <SelectItem value="MONTHLY" text="Monthly" />
      <SelectItem value="QUARTERLY" text="Quarterly" />
      <SelectItem value="SEMI_ANNUALLY" text="Every six months" />
      <SelectItem value="ANNUALLY" text="Annually" />
    </Select>
    <Select size="sm" id={`${id}-type`} name="group_payment_type" labelText="Payment type at enrollment" value={paymentType} disabled={!frequency}
      onChange={(event) => {
        setPaymentType(event.target.value);
        setPaid("");
      }}>
      <SelectItem value="" text="No payment at enrollment" />
      <SelectItem value="FULL" text="Full payment" />
      <SelectItem value="PARTIAL" text="Partial payment" />
    </Select>
    <FormattedNumberInput size="sm" id={`${id}-paid`} name="group_amount_paid" labelText="Amount paid at enrollment (UGX)"
      minValue={0.01} maxValue={paymentType === "PARTIAL" ? partialLimit : undefined} maxDigits={12}
      value={paymentType === "FULL" ? quote : paid} onValueChange={setPaid}
      disabled={!paymentType} readOnly={paymentType === "FULL"} required={paymentType === "PARTIAL"} />
    {paymentType && <>
      <Select size="sm" id={`${id}-method`} name="group_payment_method" labelText="Payment method" defaultValue="" required>
        <SelectItem value="" text="Select payment method" />
        <SelectItem value="CASH" text="Cash" />
        <SelectItem value="MOBILE_MONEY" text="Mobile money" />
        <SelectItem value="BANK_TRANSFER" text="Bank transfer" />
        <SelectItem value="CARD" text="Card" />
        <SelectItem value="CHEQUE" text="Cheque" />
      </Select>
      <TextInput size="sm" id={`${id}-date`} name="group_payment_date" labelText="Payment date" type="date" defaultValue={paymentDate} max={paymentDate} required />
      <TextInput size="sm" id={`${id}-receipt`} name="group_payment_receipt" labelText="Receipt number" maxLength={255} required />
      <TextInput size="sm" id={`${id}-reference`} name="group_payment_reference" labelText="Transaction reference" maxLength={255} />
    </>}
  </>;
}
