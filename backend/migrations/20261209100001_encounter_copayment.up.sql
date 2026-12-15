DO $$
BEGIN
    ALTER TABLE service_encounter
        ADD COLUMN IF NOT EXISTS copayment_amount numeric(12, 2),
        ADD COLUMN IF NOT EXISTS copayment_method text;

    IF EXISTS (
        SELECT 1
        FROM pg_attribute
        WHERE attrelid = 'service_encounter'::regclass
          AND NOT attisdropped
          AND (
              (attname = 'copayment_amount' AND format_type(atttypid, atttypmod) <> 'numeric(12,2)')
              OR (attname = 'copayment_method' AND format_type(atttypid, atttypmod) <> 'text')
              OR (attname IN ('copayment_amount', 'copayment_method') AND attnotnull)
          )
    ) THEN
        RAISE EXCEPTION 'service_encounter copayment columns must be nullable numeric(12,2) and text';
    END IF;

    -- Install the expected check even if the columns or the check were created manually.
    ALTER TABLE service_encounter
        DROP CONSTRAINT IF EXISTS service_encounter_copayment_check,
        ADD CONSTRAINT service_encounter_copayment_check CHECK (
            (copayment_amount IS NULL AND copayment_method IS NULL)
            OR (
                copayment_amount IS NOT NULL AND copayment_amount > 0 AND copayment_amount <> 'NaN'::numeric
                AND copayment_method IS NOT NULL
                AND copayment_method IN ('CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'CARD', 'CHEQUE')
            )
        );
END
$$;
