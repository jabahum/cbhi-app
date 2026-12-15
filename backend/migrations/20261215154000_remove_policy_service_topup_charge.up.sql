DO $$
BEGIN
    LOCK TABLE policy_service IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'policy_service'::regclass
               AND attname = 'copayment_amount' AND NOT attisdropped) THEN
        IF EXISTS (SELECT FROM policy_service WHERE copayment_amount <> 0) THEN
            RAISE EXCEPTION 'Review nonzero policy_service.copayment_amount values before removing fixed charges';
        END IF;
        ALTER TABLE policy_service DROP COLUMN copayment_amount;
    END IF;
END $$;
