BEGIN;
-- Entries are identified by ID; a month may contain multiple costs of any type.
ALTER TABLE administrative_cost DROP CONSTRAINT administrative_cost_scheme_facility_month_key;
COMMIT;
