import type { Level, Topic, Track } from './types/quiz'

/** Friend challenge settings shared by the pages and the server. */
export const CHALLENGE_COUNTS = [10, 15, 20] as const
export const CHALLENGE_MINUTES = [5, 10, 15, 20, 30] as const
/** How long the challenge stays open, in hours */
export const CHALLENGE_WINDOWS = [1, 3, 24, 72] as const
/** Player limits the host can pick */
export const PLAYER_LIMITS = [10, 30, 50, 100, 300] as const
export const MAX_PLAYERS = 300

/** Challenge code in the link: 6 letters and digits that can't be mixed up when read out */
export const CODE_RE = /^[a-hjkmnp-z2-9]{6}$/
export const readCode = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '')
/** A player's personal code, shown as XXXX-XXXX */
export const PIN_RE = /^[A-HJKMNP-Z2-9]{8}$/
export const formatPin = (p: string) => `${p.slice(0, 4)}-${p.slice(4)}`
export const readPin = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')

export interface ChallengePlayer {
  id: string
  name: string
  score: number
  total: number
  durationMs: number
  rank: number
}

export interface ChallengeView {
  code: string
  title: string | null
  host: string | null
  track: Track
  level: Level
  topics: Topic[]
  count: number
  minutes: number
  maxPlayers: number
  opensAt: number
  closesAt: number
  now: number
  status: 'soon' | 'open' | 'closed'
  /** Players who started; finished ones are on the board */
  started: number
  board: ChallengePlayer[]
}

/** What the join endpoint answers: a normal test, plus the player's entry */
export interface ChallengeRun {
  code: string
  player: string
  pin: string
  /** ms timestamp: hand in before this */
  deadline: number
}

/** Kept on the device: a challenge in progress, so a reload can pick it up again */
export const RUN_KEY = 'pci_ch_run'
/** Kept on the device: challenges this device made (with the host secret) or played */
export const MINE_KEY = 'pci_ch_mine'
