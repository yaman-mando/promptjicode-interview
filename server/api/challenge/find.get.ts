import { PIN_RE, readPin } from '#shared/challenge'

/**
 * A player's personal code → their challenge and result, from any device.
 * The code is stored only as a keyed hash, and lookups are rate limited so codes can't be guessed.
 */
export default defineEventHandler(async (event) => {
  const pin = readPin(String(getQuery(event).pin ?? ''))
  if (!PIN_RE.test(pin)) throw createError({ statusCode: 400, statusMessage: 'Bad code' })
  await limitAction(event, 'ch-find', 20)
  const p = await useDB(event).prepare('SELECT challenge_id, attempt_id FROM challenge_players WHERE pin = ?')
    .bind(await keyHash(event, 'pin', pin)).first<{ challenge_id: string, attempt_id: string | null }>()
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return { code: p.challenge_id, attempt: p.attempt_id }
})
