-- The principal declares this count when purchasing package coverage.
ALTER TABLE policy_member
    ADD COLUMN IF NOT EXISTS dependants_covered integer NOT NULL DEFAULT 0
    CHECK (dependants_covered >= 0);
