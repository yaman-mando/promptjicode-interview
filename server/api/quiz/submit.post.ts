import { CODE_RE } from '#shared/challenge'
import { isTrack } from '#shared/types/quiz'
import type { SubmitBody } from '#shared/types/quiz'

const MAX_TEST_AGE_MS = 2 * 60 * 60 * 1000 // a test can be submitted up to 2 hours after it started

export default defineEventHandler(async (event) => {
  const body = await readBody<SubmitBody>(event)

  if (!body || !isLevel(body.level) || !isMode(body.mode) || body.mode === 'open' || !isTrack(body.track)
    || !Array.isArray(body.questionIds) || !Array.isArray(body.answers)
    || body.questionIds.length === 0 || body.questionIds.length !== body.answers.length
    || typeof body.startedAt !== 'number' || typeof body.token !== 'string' || typeof body.timeLimit !== 'number') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid submission' })
  }

  const now = Date.now()
  if (body.startedAt > now || now - body.startedAt > MAX_TEST_AGE_MS) {
    throw createError({ statusCode: 400, statusMessage: 'Test expired' })
  }
  // A challenge run seals its code and the player's entry into the token too
  const challenge = typeof body.challenge === 'string' && CODE_RE.test(body.challenge) ? body.challenge : undefined
  const player = challenge && typeof body.player === 'string' && /^[a-f0-9]{12}$/.test(body.player) ? body.player : undefined
  const seal = { track: body.track, mode: body.mode, level: body.level, timeLimit: body.timeLimit, startedAt: body.startedAt, ids: body.questionIds, challenge, player }
  if (!(await verifyTest(event, seal, body.token))) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid test token' })
  }

  // Grade on the server
  let score = 0
  const topics = new Set<string>()
  const answers = await Promise.all(body.questionIds.map(async (id, i) => {
    const q = getQuestion(id)
    if (!q) throw createError({ statusCode: 400, statusMessage: 'Unknown question' })
    topics.add(q.topic)
    // The browser answers by shown position; turn it back into the original option
    const chosen = await toOriginal(event, body.startedAt, q, body.answers[i])
    if (chosen === q.answer) score++
    return chosen
  }))

  const total = body.questionIds.length
  const durationMs = now - body.startedAt
  let name = cleanName(body.name)
  const db = useDB(event)
  type Entry = { name: string, deadline: number, submitted_at: number | null }
  const entry = challenge && player
    ? await db.prepare('SELECT name, deadline, submitted_at FROM challenge_players WHERE id = ? AND challenge_id = ?').bind(player, challenge).first<Entry>()
    : null
  if (entry) name = entry.name
  const saved = await saveAttempt(event, {
    track: body.track,
    mode: body.mode,
    level: body.level,
    locale: toLocale(body.locale),
    score,
    total,
    ratio: score / total,
    durationMs,
    ids: body.questionIds,
    answers,
    token: body.token,
    timeLimit: body.timeLimit,
    topics: body.mode === 'custom' ? [...topics] : null,
    estimate: null,
    name,
    challengeId: entry ? challenge : null,
  })
  // On the board only if handed in on time (20 seconds' grace for the network) and only once
  if (entry && !entry.submitted_at && now <= entry.deadline + 20_000) {
    await db.prepare(`UPDATE challenge_players SET submitted_at = ?, score = ?, total = ?, duration_ms = ?, attempt_id = ?
                      WHERE id = ? AND challenge_id = ? AND submitted_at IS NULL`)
      .bind(now, score, total, durationMs, saved.id, player, challenge).run()
    forgetView(challenge!)
  }
  return { ...saved, challenge: entry ? challenge : undefined }
})
