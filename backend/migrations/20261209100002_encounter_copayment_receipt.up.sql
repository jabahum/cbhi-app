DO $$
BEGIN
    ALTER TABLE service_encounter
        ADD COLUMN IF NOT EXISTS copayment_receipt_number varchar(64);

    IF EXISTS (
        SELECT 1
        FROM pg_attribute
        WHERE attrelid = 'service_encounter'::regclass
          AND attname = 'copayment_receipt_number'
          AND NOT attisdropped
          AND (format_type(atttypid, atttypmod) <> 'character varying(64)' OR attnotnull)
    ) THEN
        RAISE EXCEPTION 'service_encounter.copayment_receipt_number must be nullable varchar(64)';
    END IF;

    ALTER TABLE service_encounter
        DROP CONSTRAINT IF EXISTS service_encounter_copayment_receipt_check,
        ADD CONSTRAINT service_encounter_copayment_receipt_check CHECK (
            copayment_receipt_number IS NULL
            OR (copayment_amount IS NOT NULL AND btrim(copayment_receipt_number) <> '')
        );
END
$$;
