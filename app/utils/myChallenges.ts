import { MINE_KEY } from '#shared/challenge'

/** Challenges this device made or played, newest first. Kept only on the device. */
export interface MyChallenge {
  code: string
  title?: string | null
  /** host secret: lets this device hide a player from the board */
  key?: string
  player?: string
  pin?: string
  attempt?: string
  at?: number
}

export function myChallenges(): MyChallenge[] {
  try { return JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as MyChallenge[] }
  catch { return [] }
}

export function myChallenge(code: string) {
  return myChallenges().find(c => c.code === code)
}

/** Adds to (or updates) this device's list; keeps the 20 newest */
export function rememberChallenge(c: MyChallenge) {
  const list = myChallenges()
  const old = list.find(x => x.code === c.code)
  const merged = { ...old, ...c, at: Date.now() }
  const next = [merged, ...list.filter(x => x.code !== c.code)].slice(0, 20)
  try { localStorage.setItem(MINE_KEY, JSON.stringify(next)) }
  catch { /* private mode */ }
}

/** A random id for this device, so one device enters a challenge once */
export function deviceId() {
  try {
    let id = localStorage.getItem('pci_dev')
    if (!id) {
      id = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem('pci_dev', id)
    }
    return id
  }
  catch { return [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('') }
}
