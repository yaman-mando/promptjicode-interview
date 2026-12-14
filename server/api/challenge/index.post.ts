import { CHALLENGE_COUNTS, CHALLENGE_MINUTES, PLAYER_LIMITS } from '#shared/challenge'
import { isRude } from '#shared/profanity'
import { TRACKS, isTrack, trackTopics } from '#shared/types/quiz'

/**
 * Makes a friend challenge. The questions are fixed now, so every player gets the same ones.
 * Answers the code and a secret the host's device keeps (to hide a rude name later).
 */
export default defineEventHandler(async (event) => {
  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  if (!isTrack(body.track) || !isLevel(body.level)) throw createError({ statusCode: 400, statusMessage: 'Bad track or level' })
  const track = body.track
  const level = body.level
  const core = TRACKS[track].core
  let topics = parseTopics(body.topics).filter(t => trackTopics(track).includes(t))
  if (topics.length === core.length && core.every(t => topics.includes(t))) topics = []
  const count = CHALLENGE_COUNTS.includes(Number(body.count) as never) ? Number(body.count) : 10
  const minutes = CHALLENGE_MINUTES.includes(Number(body.minutes) as never) ? Number(body.minutes) : 10
  const maxPlayers = PLAYER_LIMITS.includes(Number(body.maxPlayers) as never) ? Number(body.maxPlayers) : 50
  const now = Date.now()
  const opensAt = Math.round(Number(body.opensAt))
  const closesAt = Math.round(Number(body.closesAt))
  if (!Number.isFinite(opensAt) || !Number.isFinite(closesAt)) throw createError({ statusCode: 400, statusMessage: 'Bad time' })
  // Opens from now to 30 days ahead, stays open at least the challenge length and at most 7 days
  if (opensAt < now - 5 * 60_000 || opensAt > now + 30 * 86400_000
    || closesAt - opensAt < minutes * 60_000 || closesAt - opensAt > 7 * 86400_000) {
    throw createError({ statusCode: 400, statusMessage: 'Bad time' })
  }
  const title = cleanTitle(body.title)
  const host = cleanPlayerName(body.host)
  if (isRude(title) || isRude(host)) throw createError({ statusCode: 422, statusMessage: 'Rude' })
  await limitAction(event, 'ch-make', 10)

  const db = useDB(event)
  // Site-wide brake: if something floods challenges from many addresses, stop at 500 a day
  const today = await db.prepare('SELECT COUNT(*) AS n FROM challenges WHERE created_at > ?').bind(now - 86400_000).first<{ n: number }>()
  if ((today?.n ?? 0) >= 500) throw createError({ statusCode: 503, statusMessage: 'Busy' })

  const ids = pickQuestions(level, count, topics.length ? topics : core).map(q => q.id)
  if (ids.length < 5) throw createError({ statusCode: 404, statusMessage: 'Not enough questions' })
  const secret = newId(16)
  let code = ''
  for (let i = 0; i < 5 && !code; i++) {
    const c = randomCode()
    const r = await db.prepare(`INSERT OR IGNORE INTO challenges (id, title, host, host_key, track, level, topics, question_ids, minutes, max_players, opens_at, closes_at, created_at)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(c, title, host, await keyHash(event, 'host', secret), track, level, topics.length ? JSON.stringify(topics) : null,
        JSON.stringify(ids), minutes, maxPlayers, Math.max(opensAt, now - 60_000), closesAt, now).run()
    if (r.meta.changes) code = c
  }
  if (!code) throw createError({ statusCode: 500, statusMessage: 'Try again' })
  // Now and then, delete challenges closed more than 30 days ago, with their players
  if (Math.random() < 0.05) {
    const old = now - 30 * 86400_000
    const cleanup = db.batch([
      db.prepare('DELETE FROM challenge_players WHERE challenge_id IN (SELECT id FROM challenges WHERE closes_at < ?)').bind(old),
      db.prepare('DELETE FROM challenges WHERE closes_at < ?').bind(old),
    ])
    event.context.cloudflare?.context?.waitUntil?.(cleanup)
  }
  return { code, key: secret }
})
