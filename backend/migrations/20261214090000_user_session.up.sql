-- One row per sign-in. Access tokens carry the session id, so a revoked or
-- expired session stops every token issued for it on the next request.
-- A user holds one open session: signing in elsewhere revokes it.
CREATE TABLE IF NOT EXISTS user_session (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id bigint NOT NULL REFERENCES "user"(id),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_agent varchar(512),
    revoked_at timestamptz,
    revoked_by bigint REFERENCES "user"(id),
    revoke_reason varchar(50)
);

-- Databases that ran an earlier draft of this migration lack these.
ALTER TABLE user_session ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE user_session ADD COLUMN IF NOT EXISTS user_agent varchar(512);
UPDATE user_session s SET revoked_at = CURRENT_TIMESTAMP, revoke_reason = 'signed_in_elsewhere'
WHERE revoked_at IS NULL AND EXISTS (SELECT 1 FROM user_session newer
    WHERE newer.user_id = s.user_id AND newer.revoked_at IS NULL AND (newer.created_at, newer.id::text) > (s.created_at, s.id::text));

DROP INDEX IF EXISTS idx_user_session_user_active;
CREATE UNIQUE INDEX idx_user_session_user_active ON user_session (user_id) WHERE revoked_at IS NULL;
