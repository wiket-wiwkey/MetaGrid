import raw from './matchups.json' with { type: 'json' }

export interface MatchupEntry {
  id: string
  matches: number
  delta: number
}
export interface MatchupRole {
  games: number
  baseline: number | null
  synergy: MatchupEntry[]
  counter: MatchupEntry[]
  weak: MatchupEntry[]
}
type RawEntry = [id: string, matches: number, delta: number]
type RawRole = {
  games: number
  baseline: number | null
  synergy: RawEntry[]
  counter: RawEntry[]
  weak: RawEntry[]
}
type RawFile = {
  updated: string
  minGames: number
  minMatches: number
  heroes: Record<string, Record<string, RawRole>>
}

const file = raw as unknown as RawFile
export const matchupsUpdated = file.updated
export const MIN_GAMES = file.minGames
export const MIN_MATCHES = file.minMatches

const parse = (rows: RawEntry[]): MatchupEntry[] =>
  rows.map(([id, matches, delta]) => ({ id, matches, delta }))
const roles = new Map<string, MatchupRole>()
for (const [hero, entries] of Object.entries(file.heroes)) {
  for (const [role, item] of Object.entries(entries)) {
    roles.set(hero + ':' + role, {
      games: item.games,
      baseline: item.baseline,
      synergy: parse(item.synergy),
      counter: parse(item.counter),
      weak: parse(item.weak),
    })
  }
}
export function matchupsFor(hero: string, role: number) {
  return roles.get(hero + ':' + role)
}
export function formatDelta(delta: number) {
  return (delta > 0 ? '+' : '') + delta.toFixed(1)
}
export function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}
