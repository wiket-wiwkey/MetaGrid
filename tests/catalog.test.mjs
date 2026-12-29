import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  validate,
  ordered,
  matches,
  portrait,
  art,
  upgrade,
  tiers,
  isMatch,
  otherPatch,
  heroTier,
  tierFor,
  sortedRoles,
} from '../src/model.ts'
const data = JSON.parse(readFileSync(new URL('../src/defaults.json', import.meta.url)))
const steam = 'https://steamcommunity.com/sharedfiles/filedetails/?id=123'

test('Стартовый каталог и локальные PNG', () => {
  assert.equal(validate(data), '')
  assert.equal(data.heroes.length, 128)
  for (const h of data.heroes) {
    assert.ok(h.description && h.tracker)
    assert.ok(Array.isArray(h.guides))
    assert.equal(typeof h.roleTiers, 'object')
    assert.ok(!('tier' in h) && !('steam' in h))
    for (const role of h.roles) assert.ok(tiers.includes(tierFor(h, role)))
    for (const src of [art(h), portrait(h)]) {
      const file = readFileSync(new URL('../public' + src, import.meta.url))
      assert.equal(file.subarray(1, 4).toString(), 'PNG', src)
      assert.ok(file.length > 5000)
    }
  }
})
test('Поиск и порядок показа', () => {
  for (const [text, id] of [
    ['  ТРакса ', 'drow_ranger'],
    ['аКс', 'axe'],
    ['Anti Mage', 'antimage'],
    ['минер', 'techies'],
  ])
    assert.ok(
      matches(
        data.heroes.find((h) => h.id === id),
        text,
      ),
    )
  const [a, b, c, d] = data.heroes
  assert.deepEqual(
    ordered([{ ...b, visible: true }, a, { ...c, visible: false }, d]).map((h) => h.id),
    [a.id, d.id, b.id],
  )
})
test('Редактор отклоняет невалидные данные', () => {
  const replace = (extra) => ({ ...data, heroes: [{ ...data.heroes[0], ...extra }] })
  for (const extra of [
    { roleTiers: { 3: 'X' } },
    { roleTiers: { 3: 'C' } },
    { roleTiers: { 1: 'S' } },
    { roleTiers: [] },
    { summary: 'x'.repeat(241) },
    { roles: [] },
    { roles: [0] },
    { attr: 5 },
    { description: 'x'.repeat(8001) },
    { portrait: 'file:///root' },
    { tracker: 'javascript:void(0)' },
    { guides: [{ role: 3, url: 'https://steamcommunity.com.example.com/', patch: '', date: '' }] },
    { guides: [{ role: 1, url: steam, patch: '', date: '' }] },
    { guides: [{ role: 3, url: '', patch: '', date: '' }] },
    { guides: [{ role: 3, url: 'http://steamcommunity.com/x', patch: '', date: '' }] },
    { guides: [{ role: 3, url: steam, patch: '7.42a', date: '2026-02-29' }] },
    { guides: [{ role: 3, url: steam, patch: 'x'.repeat(21), date: '' }] },
    { guides: 'нет' },
  ])
    assert.ok(validate(replace(extra)))
  assert.equal(validate(replace({ roleTiers: { 3: 'A' } })), '')
  assert.equal(validate(replace({ guides: [{ role: 3, url: steam, patch: '', date: '' }] })), '')
  assert.ok(validate({ ...data, heroes: [data.heroes[0], data.heroes[0]] }))
})
test('В каждой группе алфавитный порядок сохраняется при смене тира', () => {
  const roster = ordered(data.heroes)
  assert.deepEqual(
    roster
      .filter((h) => h.attr === 0)
      .slice(0, 4)
      .map((h) => h.name),
    ['Alchemist', 'Axe', 'Bristleback', 'Centaur Warrunner'],
  )
  assert.deepEqual(
    ordered(
      data.heroes.map((h) => ({
        ...h,
        roleTiers: Object.fromEntries(h.roles.map((r) => [r, 'S'])),
      })),
    ).map((h) => h.id),
    roster.map((h) => h.id),
  )
  assert.deepEqual(tiers, ['S', 'A', 'B'])
  for (const hero of roster) assert.ok(hero.summary.length > 5)
})
test('Сочетание фильтров роли, тира и поиска', () => {
  const axe = data.heroes.find((h) => h.id === 'axe')
  assert.equal(tierFor(axe, 3), 'S')
  assert.equal(heroTier(axe), 'S')
  assert.equal(isMatch(axe, 3, 'S', 'Акс'), true)
  assert.equal(isMatch(axe, 1, 'S', 'Акс'), false)
  assert.equal(isMatch(axe, 3, 'A', 'Акс'), false)
  assert.equal(isMatch(axe, 0, '', 'Акс'), true)

  const pudge = {
    ...axe,
    id: 'pudge',
    name: 'Pudge',
    aliases: 'пудж',
    roles: [5, 4, 3],
    roleTiers: { 3: 'S', 4: 'A', 5: 'B' },
  }
  assert.equal(tierFor(pudge, 4), 'A')
  assert.equal(tierFor(pudge, 2), '')
  assert.equal(heroTier(pudge), 'S')
  assert.equal(heroTier(pudge, 5), 'B')
  assert.deepEqual(sortedRoles(pudge), [3, 4, 5])
  assert.equal(isMatch(pudge, 4, 'A', ''), true)
  assert.equal(isMatch(pudge, 4, 'S', ''), false)
  assert.equal(isMatch(pudge, 0, 'B', ''), true)
  assert.equal(isMatch(pudge, 0, 'A', ''), true)

  const bare = { ...pudge, roleTiers: {} }
  const catalog = { ...data, heroes: [bare] }
  assert.equal(validate(catalog), '')
  assert.equal(heroTier(bare), '')
  assert.equal(isMatch(bare, 0, '', ''), true)
  for (const tier of tiers) assert.equal(isMatch(bare, 0, tier, ''), false)
})
test('Старые JSON и D1 переходят на новую схему без потери записей', () => {
  const old = structuredClone(data)
  delete old.heroes[0].summary
  delete old.heroes[0].roleTiers
  delete old.heroes[0].guides
  delete old.heroes[1].roleTiers
  delete old.heroes[1].guides
  old.heroes[1].tier = 'C'
  old.heroes[1].summary = 'Мой тест'
  delete old.heroes[2].roleTiers
  delete old.heroes[2].guides
  old.heroes[2].tier = 'A'
  old.heroes[2].visible = false
  delete old.heroes[3].roleTiers
  delete old.heroes[3].guides
  old.heroes[3].summary = ''
  delete old.heroes[4].guides
  old.heroes[4].steam = steam
  old.heroes[4].guidePatch = '7.41f'
  old.heroes[4].guideDate = '2026-09-15'
  const upgraded = upgrade(old, data)
  assert.equal(validate(upgraded), '')
  assert.equal(upgraded.heroes.length, old.heroes.length)
  assert.equal(upgraded.heroes[0].summary, data.heroes[0].summary)
  assert.deepEqual(upgraded.heroes[0].roleTiers, {})
  assert.equal(upgraded.heroes[1].summary, 'Мой тест')
  assert.deepEqual(
    upgraded.heroes[1].roleTiers,
    Object.fromEntries(old.heroes[1].roles.map((r) => [r, 'B'])),
  )
  assert.equal(upgraded.heroes[2].visible, false)
  assert.deepEqual(
    upgraded.heroes[2].roleTiers,
    Object.fromEntries(old.heroes[2].roles.map((r) => [r, 'A'])),
  )
  assert.equal(upgraded.heroes[3].summary, '')
  assert.deepEqual(upgraded.heroes[4].guides, [
    { role: old.heroes[4].roles[0], url: steam, patch: '7.41f', date: '2026-09-15' },
  ])
  for (const h of upgraded.heroes.slice(0, 5)) {
    assert.ok(!('tier' in h) && !('steam' in h) && !('guidePatch' in h) && !('guideDate' in h))
  }
  assert.equal(old.heroes[1].tier, 'C')
  assert.equal(old.heroes[0].roleTiers, undefined)
  assert.equal(validate(upgrade(data, data)), '')
})
test('Несколько руководств привязаны к позициям, патч гайда не зависит от общего', () => {
  const h = {
    ...data.heroes[1],
    roles: [3, 4],
    roleTiers: { 3: 'S', 4: 'A' },
    guides: [
      { role: 3, url: steam, patch: '7.41f', date: '2026-09-15' },
      { role: 3, url: steam + '2', patch: '', date: '' },
      { role: 4, url: steam + '3', patch: '7.42a', date: '2026-11-24' },
    ],
  }
  const catalog = { ...data, heroes: [h] }
  assert.equal(validate(catalog), '')
  assert.deepEqual(upgrade(catalog, data).heroes[0], h)
  assert.ok(otherPatch(h.guides[0].patch, '7.42a'))
  assert.ok(!otherPatch(h.guides[0].patch, '7.41F'))
  assert.ok(!otherPatch('', '7.42a'))
  assert.ok(validate({ ...catalog, heroes: [{ ...h, roleTiers: { 3: 'S', 4: 'A', 5: 'B' } }] }))
  const legacy = structuredClone(catalog)
  delete legacy.heroes[0].guides
  legacy.heroes[0].steam = steam
  legacy.heroes[0].guidePatch = '7.41f'
  legacy.heroes[0].guideDate = '2026-09-15'
  const converted = upgrade(legacy, data)
  assert.deepEqual(converted.heroes[0].guides, [
    { role: 3, url: steam, patch: '7.41f', date: '2026-09-15' },
  ])
  assert.equal(validate(converted), '')
})
