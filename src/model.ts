export const tiers = ['S', 'A', 'B']
export const attributes = ['Сила', 'Ловкость', 'Интеллект', 'Универсальные']
export const icons = ['strength', 'agility', 'intelligence', 'universal']
export const roles = ['', 'Керри', 'Мид', 'Оффлейн', 'Поддержка', 'Полная поддержка']
export const explanations = ['Приоритетный выбор', 'Сильные герои', 'Ситуативный выбор']

export interface Hero {
  id: string
  name: string
  aliases: string
  roles: number[]
  attr: number
  tier: string
  visible: boolean
  melee: boolean
  complexity: number
  summary: string
  description: string
  tracker: string
  steam: string
  guidePatch: string
  guideDate: string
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
// Upgrade legacy D1 documents and exported backups in memory. Publish persists the new format.
export function upgrade(data: Catalog, defaults: Catalog) {
  if (!Array.isArray(data?.heroes)) return data
  const examples = new Map(defaults.heroes.map((h) => [h.id, h.summary]))
  return {
    ...data,
    heroes: data.heroes.map((h) => ({
      ...h,
      tier: h?.tier === 'C' ? 'B' : (h?.tier ?? ''),
      guidePatch: h?.guidePatch ?? '',
      guideDate: h?.guideDate ?? '',
      summary: h?.summary ?? examples.get(h?.id) ?? '',
    })),
  }
}

export function isMatch(h: Hero, role: number, tier: string, query: string) {
  return (!role || h.roles.includes(role)) && (!tier || h.tier === tier) && matches(h, query)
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
      (h.tier !== '' && !tiers.includes(h.tier)) ||
      ![0, 1, 2, 3].includes(h.attr) ||
      !Array.isArray(h.roles) ||
      h.roles.length < 1 ||
      h.roles.length > 5 ||
      !h.roles.every((x) => [1, 2, 3, 4, 5].includes(x)) ||
      ![1, 2, 3].includes(h.complexity) ||
      typeof h.visible !== 'boolean' ||
      typeof h.melee !== 'boolean' ||
      !short(h.summary, 240) ||
      !short(h.description, 8000) ||
      !short(h.aliases, 300)
    )
      return h.name + ' — проверьте характеристики, текст и позиции.'
    if (!short(h.guidePatch, 20) || (h.guideDate !== '' && !validDate(h.guideDate)))
      return h.name + ' — проверьте версию и дату патча руководства.'
    if (!urlOK(h.tracker, 'dota2protracker.com') || !urlOK(h.steam, 'steamcommunity.com'))
      return (
        h.name +
        ' — нужны HTTPS-ссылки на dota2protracker.com и steamcommunity.com. Ненужное поле оставьте пустым.'
      )
    if (!urlOK(h.art) || !urlOK(h.portrait)) return h.name + ' — для изображений укажите HTTPS-ссылки.'
  }
  if (new TextEncoder().encode(JSON.stringify(data)).length > 1500000)
    return 'Объём данных превышает 1,5 МБ.'
  return ''
}
