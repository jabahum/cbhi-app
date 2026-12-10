import { FormEvent, useEffect, useState } from "react";
import {
  Button, InlineLoading, InlineNotification, Select, SelectItem,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TextInput,
} from "@carbon/react";
import { Calendar, Close, Currency } from "@carbon/icons-react";
import { getGroupPremium, recordGroupPayment, type GroupPremiumSchedule } from "../../api/groups";
import type { GroupEnrollmentInput } from "../../types/api";
import { formatNumber } from "../../utils/numberFormat";
import { FormattedNumberInput } from "../layout/FormattedNumberInput";
import { FormActions, FormSection, useGuardedClose, useResetRegistrationChanges } from "../layout/Registration";
import "./GroupPremiumPanel.css";

const frequencyLabels: Record<GroupPremiumSchedule["payment_frequency"], string> = {
  FULL: "One-time",
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  SEMI_ANNUALLY: "Every six months",
  ANNUALLY: "Annually",
};

export function GroupPremiumPanel({ enrollment, groupName, onPaymentRecorded, onClose }: {
  enrollment: GroupEnrollmentInput & { id: number };
  groupName: string;
  onPaymentRecorded: () => void;
  onClose: () => void;
}) {
  const close = useGuardedClose()(onClose);
  const resetChanges = useResetRegistrationChanges();
  const [schedule, setSchedule] = useState<GroupPremiumSchedule | null>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [receiptSaved, setReceiptSaved] = useState(false);
  const [amountReceived, setAmountReceived] = useState("");
  const { id, start_date, end_date } = enrollment;
  useEffect(() => {
    let current = true;
    getGroupPremium(id).then((value) => { if (current) setSchedule(value); })
      .catch((cause: Error) => { if (current) setError(cause.message); });
    return () => { current = false; };
  }, [id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !canRecordPayment) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setError("");
    setReceiptSaved(false);
    setSaving(true);
    try {
      await recordGroupPayment(id, {
        receipt_number: value("receipt_number"), payment_reference: value("payment_reference"),
        payment_date: value("payment_date"), payment_method: value("payment_method"),
        amount_received: Number(value("amount_received")),
      });
      form.reset();
      setAmountReceived("");
      resetChanges();
      setReceiptSaved(true);
      onPaymentRecorded();
      setSchedule(await getGroupPremium(id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save group premium.");
    } finally {
      setSaving(false);
    }
  }

  const balance = schedule?.installments.reduce((sum, item) => sum + Math.round(item.amount_due * 100) - Math.round((item.amount_paid ?? 0) * 100), 0) ?? 0;

  const canRecordPayment = Boolean(schedule && balance > 0);

  return <div className="group-create-panel">
    <header>
      <div>
        <p className="eyebrow">Group premium</p>
        <h2>Group payments</h2>
      </div>
      <Button kind="ghost" hasIconOnly iconDescription="Close form" renderIcon={Close} disabled={saving} onClick={close} />
    </header>
    <p><strong>{groupName}</strong> · {start_date} to {end_date}</p>
    <form onSubmit={submit}>
      {error && <InlineNotification kind="error" title="Group premium" subtitle={error} lowContrast onClose={() => setError("")} />}
      {receiptSaved && <InlineNotification kind="success" title="Payment recorded" lowContrast onClose={() => setReceiptSaved(false)} />}
      {schedule === undefined && !error && <InlineLoading description="Loading group premium…" />}
      {schedule === null && <InlineNotification kind="info" title="This enrollment has no group premium schedule." lowContrast hideCloseButton />}
      {(schedule || enrollment.copayments.length > 0) && <FormSection id="group-payment-summary" title="Premium summary" icon={<Currency size={19} />}>
        <dl className="group-premium-summary" aria-label="Premium summary details" tabIndex={0}>
          {schedule && <>
            <div><dt className="cds--label">Payment frequency</dt><dd>{frequencyLabels[schedule.payment_frequency]}</dd></div>
            <div><dt className="cds--label">Outstanding premium</dt><dd>UGX {formatNumber(balance / 100)}</dd></div>
            {schedule.initial_payment_type && <div>
              <dt className="cds--label">Payment at enrollment</dt>
              <dd>{schedule.initial_payment_type === "FULL" ? "Full payment" : "Partial payment"}</dd>
            </div>}
          </>}
          {enrollment.copayments.map((item) => <div key={item.service_type}>
            <dt className="cds--label">{item.service_type} copayment</dt>
            <dd>UGX {formatNumber(item.copayment_amount)}</dd>
          </div>)}
        </dl>
      </FormSection>}
      {canRecordPayment && <FormSection id="group-payment-receipt-fields" title="Record payment" icon={<Currency size={19} />}>
        <div className="member-section-grid">
          <FormattedNumberInput size="sm" id="group-payment-amount" name="amount_received" labelText="Amount received (UGX)"
            value={amountReceived} onValueChange={setAmountReceived} minValue={0.01} maxValue={balance / 100} maxDigits={12} required />
          <TextInput size="sm" id="group-payment-date" name="payment_date" labelText="Payment date" type="date" required />
          <Select size="sm" id="group-payment-method" name="payment_method" labelText="Payment method" required>
            <SelectItem value="" text="Select method" />
            <SelectItem value="CASH" text="Cash" />
            <SelectItem value="MOBILE_MONEY" text="Mobile money" />
            <SelectItem value="BANK_TRANSFER" text="Bank transfer" />
            <SelectItem value="CARD" text="Card" />
            <SelectItem value="CHEQUE" text="Cheque" />
          </Select>
          <TextInput size="sm" id="group-payment-receipt" name="receipt_number" labelText="Receipt number" required maxLength={255} />
          <TextInput size="sm" id="group-payment-reference" name="payment_reference" labelText="Transaction reference (optional)" maxLength={255} />
        </div>
      </FormSection>}
      {schedule && <FormSection id="group-payment-schedule" title="Installment schedule" icon={<Calendar size={19} />}>
        <Table size="sm" aria-label="Group premium installments">
          <TableHead>
            <TableRow>
              <TableHeader>Due date</TableHeader>
              <TableHeader>Amount due (UGX)</TableHeader>
              <TableHeader>Paid (UGX)</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {schedule.installments.map((item) => <TableRow key={item.due_date}>
              <TableCell>{item.due_date}</TableCell>
              <TableCell>{formatNumber(item.amount_due)}</TableCell>
              <TableCell>{formatNumber(item.amount_paid ?? 0)}</TableCell>
            </TableRow>)}
          </TableBody>
        </Table>
      </FormSection>}
      <FormActions>
        <Button type="button" kind="secondary" disabled={saving} onClick={close}>Close</Button>
        {canRecordPayment && <Button type="submit" renderIcon={Currency} disabled={saving}>{saving ? "Recording…" : "Record payment"}</Button>}
      </FormActions>
    </form>
  </div>;
}
