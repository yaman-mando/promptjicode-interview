/** A challenge with its ranking. Public; the board is cached 15 seconds. */
export default defineEventHandler(async (event) => {
  const c = await loadChallenge(event, getRouterParam(event, 'code') ?? '')
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
  return challengeView(event, c)
})
