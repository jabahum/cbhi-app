ALTER TABLE group_enrollment
    ADD CONSTRAINT group_enrollment_start_date_not_future
    CHECK (start_date <= (CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Kampala')::date)
    NOT VALID;
