-- Private, size-limited image storage for the independent Cloudflare deployment.
CREATE TABLE IF NOT EXISTS poster_objects (
  merchant_id text NOT NULL,
  object_key text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  image_bytes bytea NOT NULL CHECK (octet_length(image_bytes) BETWEEN 1 AND 5242880),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, object_key)
);
