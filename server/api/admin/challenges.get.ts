/**
 * Friend challenges for the dashboard: how many are made and played, by day and by track,
 * and the latest ones with their players. Kept 5 minutes per isolate (?fresh=1 skips it):
 * the tables are small (rows go 30 days after a challenge closes), but D1's daily reads are shared.
 */
const CACHE_MS = 5 * 60_000
let cache: { at: number, body: unknown } | null = null

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const now = Date.now()
  if (cache && now - cache.at < CACHE_MS && getQuery(event).fresh !== '1') return cache.body
  const db = useDB(event)
  const weekAgo = now - 7 * 86400_000
  const twoWeeksAgo = now - 14 * 86400_000
  const [totals, players, daysMade, daysJoined, byTrack, recent] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS made, SUM(created_at >= ?) AS week, SUM(opens_at <= ? AND closes_at > ?) AS open_now FROM challenges`).bind(weekAgo, now, now),
    db.prepare(`SELECT COUNT(*) AS joined, SUM(submitted_at IS NOT NULL) AS done, SUM(removed) AS hidden,
                       AVG(CASE WHEN submitted_at IS NOT NULL THEN score * 1.0 / total END) AS avg_ratio FROM challenge_players`),
    db.prepare(`SELECT CAST(created_at / 86400000 AS INTEGER) AS day, COUNT(*) AS n FROM challenges WHERE created_at >= ? GROUP BY day`).bind(twoWeeksAgo),
    db.prepare(`SELECT CAST(started_at / 86400000 AS INTEGER) AS day, COUNT(*) AS n FROM challenge_players WHERE started_at >= ? GROUP BY day`).bind(twoWeeksAgo),
    db.prepare(`SELECT track, level, COUNT(*) AS n FROM challenges GROUP BY track, level ORDER BY n DESC`),
    db.prepare(`SELECT c.id, c.title, c.host, c.track, c.level, c.minutes, c.max_players, c.opens_at, c.closes_at, c.created_at,
                       json_array_length(c.question_ids) AS count,
                       COUNT(p.id) AS started, SUM(p.submitted_at IS NOT NULL) AS done,
                       MAX(CASE WHEN p.submitted_at IS NOT NULL THEN p.score * 1.0 / p.total END) AS best,
                       AVG(CASE WHEN p.submitted_at IS NOT NULL THEN p.score * 1.0 / p.total END) AS avg
                  FROM challenges c LEFT JOIN challenge_players p ON p.challenge_id = c.id AND p.removed = 0
                 GROUP BY c.id ORDER BY c.created_at DESC LIMIT 30`),
  ])
  const n = (v: unknown) => Number(v ?? 0)
  const tt = (totals!.results[0] ?? {}) as Record<string, number | null>
  const pp = (players!.results[0] ?? {}) as Record<string, number | null>
  const made = new Map((daysMade!.results as { day: number, n: number }[]).map(r => [r.day, r.n]))
  const joined = new Map((daysJoined!.results as { day: number, n: number }[]).map(r => [r.day, r.n]))
  const today = Math.floor(now / 86400_000)
  type Row = { id: string, title: string | null, host: string | null, track: string, level: string, minutes: number, max_players: number,
    opens_at: number, closes_at: number, created_at: number, count: number, started: number, done: number | null, best: number | null, avg: number | null }
  const body = {
    made: n(tt.made), week: n(tt.week), openNow: n(tt.open_now),
    joined: n(pp.joined), done: n(pp.done), hidden: n(pp.hidden),
    avgPct: pp.avg_ratio == null ? null : Math.round(pp.avg_ratio * 100),
    daily: Array.from({ length: 14 }, (_, i) => {
      const day = today - 13 + i
      return { date: new Date(day * 86400_000).toISOString().slice(0, 10), made: made.get(day) ?? 0, joined: joined.get(day) ?? 0 }
    }),
    byTrack: byTrack!.results as { track: string, level: string, n: number }[],
    recent: (recent!.results as Row[]).map(r => ({
      code: r.id, title: r.title, host: r.host, track: r.track, level: r.level, count: r.count, minutes: r.minutes, maxPlayers: r.max_players,
      opensAt: r.opens_at, closesAt: r.closes_at, createdAt: r.created_at, started: n(r.started), done: n(r.done),
      bestPct: r.best == null ? null : Math.round(r.best * 100), avgPct: r.avg == null ? null : Math.round(r.avg * 100),
      status: now < r.opens_at ? 'soon' : now < r.closes_at ? 'open' : 'closed',
    })),
    at: now,
  }
  cache = { at: now, body }
  return body
})
