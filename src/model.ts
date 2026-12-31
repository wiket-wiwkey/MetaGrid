export const tiers = ['S', 'A', 'B']
export const attributes = ['Сила', 'Ловкость', 'Интеллект', 'Универсальные']
export const icons = ['strength', 'agility', 'intelligence', 'universal']
export const roles = ['', 'Керри', 'Мид', 'Оффлейн', 'Поддержка', 'Полная поддержка']
export const explanations = ['Приоритетный выбор', 'Сильные герои', 'Ситуативный выбор']

export interface Guide {
  role: number
  url: string
  patch: string
  date: string
}
export interface Hero {
  id: string
  name: string
  aliases: string
  roles: number[]
  attr: number
  roleTiers: Partial<Record<number, string>>
  guides: Guide[]
  visible: boolean
  melee: boolean
  complexity: number
  summary: string
  description: string
  tracker: string
  portrait: string
  art: string
}
export interface Catalog {
  patch: string
  updated: string
  heroes: Hero[]
}
export interface Publication {
  version: number
  data: Catalog
}
export const portrait = (hero: Hero) => hero.portrait || '/heroes/' + hero.id + '.png'
export const art = (hero: Hero) => hero.art || '/art/' + hero.id + '.png'
export const sortedRoles = (hero: Hero) => [...hero.roles].sort((a, b) => a - b)
export const tierFor = (hero: Hero, role: number) => (role ? (hero.roleTiers?.[role] ?? '') : '')
export function heroTier(hero: Hero, role = 0) {
  if (role) return tierFor(hero, role)
  let best = ''
  for (const r of hero.roles) {
    const tier = tierFor(hero, r)
    if (tier && (!best || tiers.indexOf(tier) < tiers.indexOf(best))) best = tier
  }
  return best
}
export function bestRoles(hero: Hero) {
  const available = sortedRoles(hero)
  if (!available.length) return []
  let best = ''
  for (const role of available) {
    const tier = tierFor(hero, role)
    if (tier && (!best || tiers.indexOf(tier) < tiers.indexOf(best))) best = tier
  }
  return best ? available.filter((role) => tierFor(hero, role) === best) : []
}
export function highlightedRoles(hero: Hero, role = 0) {
  const available = sortedRoles(hero)
  const best = bestRoles(hero)
  if (!best.length) return []
  return role && available.includes(role) && tierFor(hero, role) ? [role] : best
}
export const norm = (q: string) =>
  q
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]/g, '')
export function matches(hero: Hero, query: string) {
  const q = norm(query)
  return [hero.name, hero.id, ...hero.aliases.split(' ')].some((alias) => norm(alias).includes(q))
}
const names = new Intl.Collator('en', { sensitivity: 'base', ignorePunctuation: true })
export const byName = (a: Hero, b: Hero) => names.compare(a.name, b.name)
export function ordered(heroes: Hero[]) {
  return heroes.filter((h) => h.visible).sort(byName)
}
type LegacyHero = {
  tier?: unknown
  steam?: unknown
  guidePatch?: unknown
  guideDate?: unknown
  roleTiers?: unknown
  guides?: unknown
}
const legacyTier = (value: unknown) => {
  const tier = value === 'C' ? 'B' : value
  return typeof tier === 'string' && tiers.includes(tier) ? tier : ''
}
const text = (value: unknown) => (typeof value === 'string' ? value : '')

// Upgrade legacy D1 documents and exported backups in memory. Publish persists the new format.
export function upgrade(data: Catalog, defaults: Catalog): Catalog {
  if (!Array.isArray(data?.heroes)) return data
  const examples = new Map(defaults.heroes.map((h) => [h.id, h.summary]))
  return {
    ...data,
    heroes: data.heroes.map((raw): Hero => {
      const h = raw as Hero & LegacyHero
      const roles = Array.isArray(h.roles)
        ? [...new Set(h.roles.filter((r) => [1, 2, 3, 4, 5].includes(r)))]
        : []
      const roleTiers: Record<string, string> = {}
      if (h.roleTiers && typeof h.roleTiers === 'object' && !Array.isArray(h.roleTiers)) {
        for (const r of roles) {
          const tier = legacyTier((h.roleTiers as Record<string, unknown>)[r])
          if (tier) roleTiers[r] = tier
        }
      } else if (h.tier !== undefined) {
        const tier = legacyTier(h.tier)
        if (tier) for (const r of roles) roleTiers[r] = tier
      }
      let guides: Guide[]
      if (Array.isArray(h.guides)) {
        guides = h.guides
          .filter((g): g is Guide => !!g && typeof g === 'object')
          .map((g) => ({
            role: Number(g.role),
            url: text(g.url),
            patch: text(g.patch),
            date: text(g.date),
          }))
      } else {
        const url = text(h.steam)
        guides = url
          ? [{ role: roles[0] ?? 0, url, patch: text(h.guidePatch), date: text(h.guideDate) }]
          : []
      }
      const { tier, steam, guidePatch, guideDate, ...rest } = h
      return {
        ...(rest as Hero),
        roles,
        roleTiers,
        guides,
        summary: h.summary ?? examples.get(h.id) ?? '',
      }
    }),
  }
}

export function isMatch(h: Hero, role: number, tier: string, query: string) {
  const tierMatches = !tier || (role ? tierFor(h, role) === tier : h.roles.some((r) => tierFor(h, r) === tier))
  return (!role || h.roles.includes(role)) && tierMatches && matches(h, query)
}
function urlOK(value: string, domain?: string) {
  if (value === '') return true
  if (typeof value !== 'string' || value.length > 1500) return false
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      (!domain || url.hostname === domain || url.hostname === 'www.' + domain)
    )
  } catch {
    return false
  }
}
export function validDate(day: string) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const parsed = new Date(day + 'T00:00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day
}
export function otherPatch(guide: string, current: string) {
  return !!guide.trim() && guide.trim().toLowerCase() !== current.trim().toLowerCase()
}
const short = (s: string, n: number) => typeof s === 'string' && s.length <= n
const validRoleTiers = (h: Hero) =>
  !!h.roleTiers &&
  typeof h.roleTiers === 'object' &&
  !Array.isArray(h.roleTiers) &&
  Object.entries(h.roleTiers).every(
    ([role, tier]) =>
      h.roles.includes(Number(role)) && (tier === '' || (typeof tier === 'string' && tiers.includes(tier))),
  )
export function validate(data: Catalog) {
  if (
    !data ||
    !short(data.patch, 20) ||
    !data.patch.trim() ||
    !Array.isArray(data.heroes) ||
    !data.heroes.length ||
    data.heroes.length > 300
  )
    return 'Проверьте номер патча и список героев.'
  const ids = new Set<string>()
  for (const h of data.heroes) {
    if (
      !h ||
      !short(h.name, 60) ||
      !h.name.trim() ||
      !short(h.id, 60) ||
      !/^[a-z0-9_]+$/.test(h.id) ||
      ids.has(h.id)
    )
      return 'У каждого героя должно быть имя и уникальный идентификатор.'
    ids.add(h.id)
    if (
      ![0, 1, 2, 3].includes(h.attr) ||
      !Array.isArray(h.roles) ||
      h.roles.length < 1 ||
      h.roles.length > 5 ||
      !h.roles.every((x) => [1, 2, 3, 4, 5].includes(x)) ||
      !validRoleTiers(h) ||
      ![1, 2, 3].includes(h.complexity) ||
      typeof h.visible !== 'boolean' ||
      typeof h.melee !== 'boolean' ||
      !short(h.summary, 240) ||
      !short(h.description, 8000) ||
      !short(h.aliases, 300)
    )
      return h.name + ' — проверьте характеристики, тиры по позициям, текст и позиции.'
    if (!Array.isArray(h.guides) || h.guides.length > 30)
      return h.name + ' — проверьте список руководств.'
    for (const g of h.guides) {
      if (
        !g ||
        !h.roles.includes(g.role) ||
        typeof g.url !== 'string' ||
        !g.url.trim() ||
        !short(g.patch, 20) ||
        (g.date !== '' && !validDate(g.date)) ||
        !urlOK(g.url, 'steamcommunity.com')
      )
        return (
          h.name +
          ' — у каждого руководства укажите позицию героя, ссылку на steamcommunity.com, версию и корректную дату патча.'
        )
    }
    if (!urlOK(h.tracker, 'dota2protracker.com'))
      return (
        h.name +
        ' — нужна HTTPS-ссылка на dota2protracker.com. Ненужное поле оставьте пустым.'
      )
    if (!urlOK(h.art) || !urlOK(h.portrait)) return h.name + ' — для изображений укажите HTTPS-ссылки.'
  }
  if (new TextEncoder().encode(JSON.stringify(data)).length > 1500000)
    return 'Объём данных превышает 1,5 МБ.'
  return ''
}
