import type { ChallengeRun } from '#shared/challenge'
import { MAX_PLAYERS } from '#shared/challenge'
import { isRude } from '#shared/profanity'
import type { StartResponse } from '#shared/types/quiz'

/**
 * Joins a challenge and hands out its questions, like /api/quiz/start. One entry per device.
 * Each player gets the challenge's questions in their own order, with their own option order.
 * The time is the challenge length, cut short if the challenge closes first.
 */
export default defineEventHandler(async (event): Promise<StartResponse & ChallengeRun> => {
  const c = await loadChallenge(event, getRouterParam(event, 'code') ?? '')
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
  const now = Date.now()
  const status = statusOf(c, now)
  if (status !== 'open' || c.closes_at - now < 60_000) throw createError({ statusCode: 423, statusMessage: status === 'soon' ? 'Not open yet' : 'Closed' })

  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  const name = cleanPlayerName(body.name)
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Name' })
  if (isRude(name)) throw createError({ statusCode: 422, statusMessage: 'Rude' })
  const device = typeof body.device === 'string' && /^[\w-]{10,40}$/.test(body.device) ? body.device : null
  if (!device) throw createError({ statusCode: 400, statusMessage: 'Device' })
  const locale = toLocale(body.locale)
  await limitAction(event, 'ch-join', 30)

  const db = useDB(event)
  const n = await db.prepare('SELECT COUNT(*) AS n FROM challenge_players WHERE challenge_id = ?').bind(c.id).first<{ n: number }>()
  if ((n?.n ?? 0) >= Math.min(MAX_PLAYERS, c.max_players)) throw createError({ statusCode: 410, statusMessage: 'Full' })

  const ids = shuffle(JSON.parse(c.question_ids) as string[])
  await limitQuestions(event, ids.length)
  const player = newId(6)
  const pin = randomCode(8).toUpperCase()
  const deadline = Math.min(now + c.minutes * 60_000, c.closes_at)
  const r = await db.prepare(`INSERT OR IGNORE INTO challenge_players (id, challenge_id, name, device, pin, started_at, deadline)
                              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(player, c.id, name, await keyHash(event, 'dev', `${c.id}|${device}`), await keyHash(event, 'pin', pin), now, deadline).run()
  if (!r.meta.changes) throw createError({ statusCode: 409, statusMessage: 'Already played' })
  forgetView(c.id)

  const questions = ids.map(getQuestion).filter(q => !!q)
  const timeLimit = Math.floor((deadline - now) / 1000)
  const topics = c.topics ? JSON.parse(c.topics) : []
  const mode = topics.length || ids.length !== QUESTIONS_PER_TEST ? 'custom' as const : 'level' as const
  const seal = { track: c.track, mode, level: c.level, timeLimit, startedAt: now, ids, challenge: c.id, player }
  return {
    track: c.track, mode, level: c.level, topics, timeLimit, startedAt: now,
    token: await signTest(event, seal),
    questions: await Promise.all(questions.map(q => toPublicShuffled(event, now, q, locale))),
    code: c.id, player, pin, deadline,
  }
})
