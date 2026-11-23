BEGIN;
ALTER TABLE administrative_cost
 ADD COLUMN details jsonb,
 ADD COLUMN scheme_key text NOT NULL DEFAULT '',
 ADD COLUMN facility_key text NOT NULL DEFAULT '';
ALTER TABLE administrative_cost DROP CONSTRAINT administrative_cost_organisation_unit_id_month_key;
ALTER TABLE administrative_cost ADD CONSTRAINT administrative_cost_scheme_facility_month_key
 UNIQUE(organisation_unit_id,month,scheme_key,facility_key);
COMMIT;
