import type { H3Event } from 'h3'
import type { ChallengePlayer, ChallengeView } from '#shared/challenge'
import { CODE_RE } from '#shared/challenge'
import type { Level, Topic, Track } from '#shared/types/quiz'

export interface ChallengeRow {
  id: string, title: string | null, host: string | null, host_key: string, track: Track, level: Level, topics: string | null,
  question_ids: string, minutes: number, max_players: number, opens_at: number, closes_at: number, created_at: number
}

// Letters and digits that can't be mixed up when read out (no 0/o, 1/l/i)
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789'
export function randomCode(n = 6) {
  const b = crypto.getRandomValues(new Uint8Array(n))
  return [...b].map(x => ALPHA[x % ALPHA.length]).join('')
}
export const newId = (bytes = 6) => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('')

/** A short keyed hash, so device ids, host secrets and personal codes are never stored as sent */
export async function keyHash(event: H3Event, kind: string, value: string) {
  const { quizSecret } = useRuntimeConfig(event)
  return (await hmac(quizSecret, `ch|${kind}|${value}`)).slice(0, 24)
}

/** A typed name: no control characters or tags, single spaces, 2–30 characters */
export function cleanPlayerName(v: unknown) {
  if (typeof v !== 'string') return null
  const s = v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30)
  return s.length >= 2 ? s : null
}
export function cleanTitle(v: unknown) {
  if (typeof v !== 'string') return null
  return v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || null
}

export const statusOf = (c: Pick<ChallengeRow, 'opens_at' | 'closes_at'>, now = Date.now()) =>
  now < c.opens_at ? 'soon' as const : now < c.closes_at ? 'open' as const : 'closed' as const

export async function loadChallenge(event: H3Event, code: string) {
  if (!CODE_RE.test(code)) return null
  return useDB(event).prepare('SELECT * FROM challenges WHERE id = ?').bind(code).first<ChallengeRow>()
}

// The board, kept 15 seconds per isolate: a whole group refreshing it costs a few reads, not hundreds.
const VIEW_MS = 15_000
const views = new Map<string, { at: number, view: ChallengeView }>()
export const forgetView = (code: string) => { views.delete(code) }

export async function challengeView(event: H3Event, c: ChallengeRow): Promise<ChallengeView> {
  const now = Date.now()
  const hit = views.get(c.id)
  const view = hit && now - hit.at < VIEW_MS ? hit.view : await buildView(event, c)
  if (!hit || hit.view !== view) {
    views.set(c.id, { at: now, view })
    if (views.size > 500) views.delete(views.keys().next().value!)
  }
  return { ...view, now, status: statusOf(c, now) }
}

async function buildView(event: H3Event, c: ChallengeRow): Promise<ChallengeView> {
  const db = useDB(event)
  const [players, started] = await db.batch([
    db.prepare(`SELECT id, name, score, total, duration_ms FROM challenge_players
                 WHERE challenge_id = ? AND submitted_at IS NOT NULL AND removed = 0
                 ORDER BY score DESC, duration_ms ASC LIMIT 300`).bind(c.id),
    db.prepare('SELECT COUNT(*) AS n FROM challenge_players WHERE challenge_id = ? AND removed = 0').bind(c.id),
  ])
  type P = { id: string, name: string, score: number, total: number, duration_ms: number }
  const board: ChallengePlayer[] = (players!.results as P[]).map((p, i) => ({
    id: p.id, name: p.name, score: p.score, total: p.total, durationMs: p.duration_ms, rank: i + 1,
  }))
  const now = Date.now()
  return {
    code: c.id, title: c.title, host: c.host, track: c.track, level: c.level,
    topics: c.topics ? JSON.parse(c.topics) as Topic[] : [],
    count: (JSON.parse(c.question_ids) as string[]).length, minutes: c.minutes, maxPlayers: c.max_players,
    opensAt: c.opens_at, closesAt: c.closes_at, now, status: statusOf(c, now),
    started: Number((started!.results[0] as { n: number } | undefined)?.n ?? 0), board,
  }
}
