CREATE TABLE media_files (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 market text NOT NULL REFERENCES markets(code),
 content_type text NOT NULL CHECK(content_type IN ('image/png','image/jpeg','image/webp')),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 12 AND 1048576),
 created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX media_market_idx ON media_files(market,created_at DESC);
