-- The visitors breakdowns filter sessions by site and start time. With only idx_sessions_first,
-- each one read the sessions of every site in the range.
CREATE INDEX IF NOT EXISTS idx_sessions_site_first ON sessions (site, first_ts);
