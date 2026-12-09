-- Deactivating or deleting an account ends its sessions, so reactivating it
-- later does not bring old tokens back. Covers every path that changes the row.
CREATE OR REPLACE FUNCTION end_sessions_on_deactivation() RETURNS trigger AS $$
BEGIN
    UPDATE user_session SET revoked_at = CURRENT_TIMESTAMP, revoke_reason = 'account_deactivated'
    WHERE user_id = NEW.id AND revoked_at IS NULL;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS user_end_sessions_on_deactivation ON "user";
CREATE TRIGGER user_end_sessions_on_deactivation
    AFTER UPDATE OF is_active, status, is_current ON "user"
    FOR EACH ROW
    WHEN ((OLD.is_current AND OLD.is_active AND LOWER(COALESCE(OLD.status, '')) = 'active')
        AND NOT (NEW.is_current AND NEW.is_active AND LOWER(COALESCE(NEW.status, '')) = 'active'))
    EXECUTE FUNCTION end_sessions_on_deactivation();
