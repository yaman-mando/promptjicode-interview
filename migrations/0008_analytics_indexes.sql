-- The visitors dashboard filters events by type and time, and sessions by site and last activity.
-- Without these, every dashboard load read the whole events table, which used up D1's daily read allowance.
CREATE INDEX IF NOT EXISTS idx_events_type_ts ON events (type, ts, session);
CREATE INDEX IF NOT EXISTS idx_sessions_site_last ON sessions (site, last_ts);
