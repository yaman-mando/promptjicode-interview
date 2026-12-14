-- Friend challenges: the same questions for everyone (each player gets them in their own order),
-- open between two times, with a live ranking. Only the name a player types is kept,
-- and everything is deleted 30 days after the challenge closes.
CREATE TABLE IF NOT EXISTS challenges (
  id           TEXT PRIMARY KEY,            -- short code in the link /c/<code>
  title        TEXT,
  host         TEXT,                        -- name of whoever made it (optional)
  host_key     TEXT NOT NULL,               -- hash of the secret kept on the host's device
  track        TEXT NOT NULL,
  level        TEXT NOT NULL,
  topics       TEXT,                        -- JSON, NULL = the track's core topics
  question_ids TEXT NOT NULL,               -- JSON, fixed when the challenge is made
  minutes      INTEGER NOT NULL,            -- time each player has
  max_players  INTEGER NOT NULL DEFAULT 50,
  opens_at     INTEGER NOT NULL,
  closes_at    INTEGER NOT NULL,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_challenges_closes ON challenges (closes_at);
CREATE INDEX IF NOT EXISTS idx_challenges_created ON challenges (created_at);

CREATE TABLE IF NOT EXISTS challenge_players (
  id           TEXT PRIMARY KEY,
  challenge_id TEXT NOT NULL,
  name         TEXT NOT NULL,
  device       TEXT NOT NULL,               -- hash of a random id kept on the device: one entry per device
  pin          TEXT,                        -- hash of the player's personal code (find the result from any device)
  started_at   INTEGER NOT NULL,
  deadline     INTEGER NOT NULL,
  submitted_at INTEGER,
  score        INTEGER,
  total        INTEGER,
  duration_ms  INTEGER,
  attempt_id   TEXT,
  removed      INTEGER NOT NULL DEFAULT 0,  -- hidden by the host (rude name, joke entry)
  UNIQUE (challenge_id, device)
);
CREATE INDEX IF NOT EXISTS idx_players_challenge ON challenge_players (challenge_id, submitted_at);
CREATE INDEX IF NOT EXISTS idx_players_pin ON challenge_players (pin);

ALTER TABLE attempts ADD COLUMN challenge_id TEXT;
