/** The host hides a player from the board (a rude name, a joke entry). Needs the secret kept on the host's device. */
export default defineEventHandler(async (event) => {
  const c = await loadChallenge(event, getRouterParam(event, 'code') ?? '')
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
  const body = await readBody<{ key?: string, player?: string }>(event)
  if (typeof body?.key !== 'string' || await keyHash(event, 'host', body.key) !== c.host_key) throw createError({ statusCode: 403, statusMessage: 'Not the host' })
  if (typeof body.player !== 'string' || !/^[a-f0-9]{12}$/.test(body.player)) throw createError({ statusCode: 400, statusMessage: 'Bad player' })
  await useDB(event).prepare('UPDATE challenge_players SET removed = 1 WHERE id = ? AND challenge_id = ?').bind(body.player, c.id).run()
  forgetView(c.id)
  return { ok: true }
})
