DROP FUNCTION group_premium_covers(bigint, date);
ALTER TABLE policy_member DROP COLUMN group_enrollment_id;
DROP TABLE group_premium_payment_allocation;
DROP TABLE group_premium_payment;
DROP TABLE group_premium_installment;
DROP TABLE group_premium_invoice;
DROP TABLE group_enrollment_copayment;
DROP TABLE group_enrollment;
