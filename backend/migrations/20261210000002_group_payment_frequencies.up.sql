ALTER TABLE group_premium_invoice
    ADD COLUMN initial_payment_type text CHECK (initial_payment_type IN ('FULL', 'PARTIAL')),
    DROP CONSTRAINT group_premium_invoice_payment_frequency_check,
    ADD CONSTRAINT group_premium_invoice_payment_frequency_check
        CHECK (payment_frequency IN ('FULL', 'MONTHLY', 'QUARTERLY', 'SEMI_ANNUALLY', 'ANNUALLY'));
