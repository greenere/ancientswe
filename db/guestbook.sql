-- Apply once in a dedicated museum database before enabling the service.
CREATE TABLE IF NOT EXISTS mase_notes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 160),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);
CREATE INDEX IF NOT EXISTS mase_public_notes ON mase_notes (approved_at DESC, id DESC)
  WHERE approved_at IS NOT NULL;

-- Separate from the messages. No visitor address goes into the book.
CREATE TABLE IF NOT EXISTS mase_limits (
  bucket text PRIMARY KEY,
  total integer NOT NULL,
  expires_at timestamptz NOT NULL
);
