-- Expired rate-limit windows are deleted by reset_at; without an index every purge scans the table.
CREATE INDEX IF NOT EXISTS rate_limits_reset_idx ON rate_limits(reset_at);

-- Browsers that completed a successful sign-in for an account. Failed attempts made from them are
-- counted separately, so attempts by third parties cannot lock the account holder out of a device
-- they already use. Only a SHA-256 hash of the cookie value is stored.
CREATE TABLE IF NOT EXISTS login_devices (
 token_hash text PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS login_devices_user_idx ON login_devices(user_id);
CREATE INDEX IF NOT EXISTS login_devices_expiry_idx ON login_devices(expires_at);
