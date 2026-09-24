ALTER TABLE policy_member
    ADD COLUMN IF NOT EXISTS principal_policy_member_id BIGINT
        REFERENCES policy_member(id);

ALTER TABLE policy_member
    DROP CONSTRAINT IF EXISTS chk_policy_member_principal_link;

ALTER TABLE policy_member
    ADD CONSTRAINT chk_policy_member_principal_link CHECK (
        (is_principal = TRUE AND principal_policy_member_id IS NULL AND relationship_type IS NULL)
        OR
        (is_principal = FALSE AND principal_policy_member_id IS NOT NULL AND relationship_type IS NOT NULL)
    ) NOT VALID;
