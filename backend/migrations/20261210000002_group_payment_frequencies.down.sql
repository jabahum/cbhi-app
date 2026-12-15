ALTER TABLE group_premium_invoice
    DROP COLUMN initial_payment_type,
    DROP CONSTRAINT group_premium_invoice_payment_frequency_check,
    ADD CONSTRAINT group_premium_invoice_payment_frequency_check
        CHECK (payment_frequency IN ('FULL', 'QUARTERLY'));
