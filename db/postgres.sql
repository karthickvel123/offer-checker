-- Apply once to your Neon PostgreSQL database before enabling checkout.
CREATE TABLE IF NOT EXISTS offer_runs (
  merchant_id text NOT NULL,
  id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, id, version)
);
CREATE TABLE IF NOT EXISTS checkout_attempts (
  merchant_id text NOT NULL,
  order_id text PRIMARY KEY,
  run_id uuid NOT NULL,
  version integer NOT NULL,
  case_id text NOT NULL,
  context jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (merchant_id, run_id, version) REFERENCES offer_runs(merchant_id, id, version)
);
CREATE TABLE IF NOT EXISTS payment_evidence (
  merchant_id text NOT NULL,
  payment_id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES checkout_attempts(order_id),
  evidence jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS runs_merchant_created ON offer_runs(merchant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS attempts_merchant_run ON checkout_attempts(merchant_id, run_id, version);

-- Private, size-limited image storage for the independent Cloudflare deployment.
CREATE TABLE IF NOT EXISTS poster_objects (
  merchant_id text NOT NULL,
  object_key text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  image_bytes bytea NOT NULL CHECK (octet_length(image_bytes) BETWEEN 1 AND 5242880),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, object_key)
);
