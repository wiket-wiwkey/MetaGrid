import raw from './matchups.json' with { type: 'json' }

export interface MatchupPosition {
  role: number
  matches: number
}
export interface MatchupEntry {
  id: string
  matches: number
  delta: number
  positions: MatchupPosition[]
}
export interface MatchupBucket {
  games: number
  baseline: number | null
  synergyGood: MatchupEntry[]
  synergyBad: MatchupEntry[]
  enemyGood: MatchupEntry[]
  enemyBad: MatchupEntry[]
}
export interface MatchupRole {
  all: MatchupBucket
  positions: Record<number, MatchupBucket>
}
type RawEntry = [id: string, matches: number, delta: number, positions?: [role: number, matches: number][]]
type RawBucket = {
  games: number
  baseline: number | null
  sg: RawEntry[]
  sb: RawEntry[]
  eg: RawEntry[]
  eb: RawEntry[]
}
type RawRole = {
  all: RawBucket
  p: Record<string, RawBucket>
}
type RawFile = {
  updated: string
  windowDays: number
  minGames: number
  minMatches: number
  heroes: Record<string, Record<string, RawRole>>
}

const file = raw as unknown as RawFile
export const matchupsUpdated = file.updated
export const MATCHUP_WINDOW_DAYS = file.windowDays
export const MIN_GAMES = file.minGames
export const MIN_MATCHES = file.minMatches

const parse = (rows: RawEntry[], position = 0): MatchupEntry[] =>
  rows.map(([id, matches, delta, positions]) => ({
    id,
    matches,
    delta,
    positions: positions?.length
      ? positions.map(([role, count]) => ({ role, matches: count }))
      : position
        ? [{ role: position, matches }]
        : [],
  }))
const bucket = (item: RawBucket, position = 0): MatchupBucket => ({
  games: item.games,
  baseline: item.baseline,
  synergyGood: parse(item.sg, position),
  synergyBad: parse(item.sb, position),
  enemyGood: parse(item.eg, position),
  enemyBad: parse(item.eb, position),
})
const roles = new Map<string, MatchupRole>()
for (const [hero, entries] of Object.entries(file.heroes)) {
  for (const [role, item] of Object.entries(entries)) {
    const positions: Record<number, MatchupBucket> = {}
    for (let pos = 1; pos <= 5; pos++) {
      const rawBucket = item.p[String(pos)]
      if (rawBucket) positions[pos] = bucket(rawBucket, pos)
    }
    roles.set(hero + ':' + role, { all: bucket(item.all), positions })
  }
}
export function matchupsFor(hero: string, role: number) {
  return roles.get(hero + ':' + role)
}
export function bucketFor(hero: string, role: number, position = 0) {
  const data = matchupsFor(hero, role)
  if (!data) return undefined
  return position ? data.positions[position] : data.all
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
