-- One row per sign-in. Access tokens carry the session id, so a revoked or
-- expired session stops every token issued for it on the next request.
CREATE TABLE IF NOT EXISTS user_session (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id bigint NOT NULL REFERENCES "user"(id),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    revoked_by bigint REFERENCES "user"(id),
    revoke_reason varchar(50)
);

CREATE INDEX IF NOT EXISTS idx_user_session_user_active ON user_session (user_id) WHERE revoked_at IS NULL;
