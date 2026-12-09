-- SEC-05a. Staff accounts confirm each session with a TOTP code (RFC 6238) before using any
-- privileged function. The secret is stored encrypted (AES-256-GCM, key outside the database);
-- totp_last_step rejects reuse of a code that was already accepted.
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_last_step bigint;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS mfa_verified_at timestamptz;
