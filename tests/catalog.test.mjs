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
} from '../src/model.ts'
const data = JSON.parse(readFileSync(new URL('../src/defaults.json', import.meta.url)))

test('Стартовый каталог и локальные PNG', () => {
  assert.equal(validate(data), '')
  assert.equal(data.heroes.length, 128)
  for (const h of data.heroes) {
    assert.ok(h.description && h.tracker)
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
    ordered([{ ...b, tier: 'B' }, a, { ...c, visible: false }, d]).map((h) => h.id),
    [a.id, d.id, b.id],
  )
})
test('Редактор отклоняет невалидные данные', () => {
  const replace = (extra) => ({ ...data, heroes: [{ ...data.heroes[0], ...extra }] })
  for (const extra of [
    { tier: 'X' },
    { tier: 'C' },
    { summary: 'x'.repeat(241) },
    { roles: [] },
    { roles: [0] },
    { attr: 5 },
    { description: 'x'.repeat(8001) },
    { portrait: 'file:///root' },
    { tracker: 'javascript:void(0)' },
    { steam: 'https://steamcommunity.com.example.com/' },
  ])
    assert.ok(validate(replace(extra)))
  assert.equal(
    validate(replace({ steam: 'https://steamcommunity.com/sharedfiles/filedetails/?id=123' })),
    '',
  )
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
    ordered(data.heroes.map((h) => ({ ...h, tier: 'S' }))).map((h) => h.id),
    roster.map((h) => h.id),
  )
  assert.deepEqual(tiers, ['S', 'A', 'B'])
  for (const hero of roster) assert.ok(hero.summary.length > 5)
})
test('Сочетание фильтров роли, тира и поиска', () => {
  const h = data.heroes.find((h) => h.id === 'axe')
  assert.equal(isMatch(h, 3, 'S', 'Акс'), true)
  assert.equal(isMatch(h, 1, 'S', 'Акс'), false)
  assert.equal(isMatch(h, 3, 'A', 'Акс'), false)
  assert.equal(isMatch(h, 0, '', 'Акс'), true)
})
test('Старые JSON и D1 переходят на новую схему без потери записей', () => {
  const old = structuredClone(data)
  delete old.heroes[0].summary
  old.heroes[1].tier = 'C'
  old.heroes[1].summary = 'Мой тест'
  old.heroes[2].visible = false
  old.heroes[3].summary = ''
  const upgraded = upgrade(old, data)
  assert.equal(validate(upgraded), '')
  assert.equal(upgraded.heroes.length, old.heroes.length)
  assert.equal(upgraded.heroes[0].summary, data.heroes[0].summary)
  assert.equal(upgraded.heroes[1].summary, 'Мой тест')
  assert.equal(upgraded.heroes[1].tier, 'B')
  assert.equal(upgraded.heroes[2].visible, false)
  assert.equal(upgraded.heroes[3].summary, '')
  assert.equal(old.heroes[1].tier, 'C')
})
test('Без тира герой виден в сетке и не проходит фильтры S, A или B', () => {
  const h = { ...data.heroes[0], tier: '' }
  const catalog = { ...data, heroes: [h] }
  assert.equal(validate(catalog), '')
  assert.equal(ordered(catalog.heroes).length, 1)
  assert.equal(upgrade(catalog, data).heroes[0].tier, '')
  assert.equal(isMatch(h, 0, '', ''), true)
  for (const tier of tiers) assert.equal(isMatch(h, 0, tier, ''), false)
})
test('Патч гайда хранится независимо от общего патча и даты публикации', () => {
  const h = {
    ...data.heroes[0],
    steam: 'https://steamcommunity.com/sharedfiles/filedetails/?id=123',
    guidePatch: '7.41f',
    guideDate: '2026-09-15',
  }
  const catalog = { ...data, heroes: [h] }
  assert.equal(validate(catalog), '')
  assert.deepEqual(upgrade(catalog, data).heroes[0], h)
  assert.ok(otherPatch(h.guidePatch, '7.42a'))
  assert.ok(!otherPatch(h.guidePatch, '7.41F'))
  assert.ok(!otherPatch('', '7.42a'))
  assert.ok(validate({ ...catalog, heroes: [{ ...h, guideDate: '2026-02-29' }] }))
  const legacy = structuredClone(catalog)
  delete legacy.heroes[0].guidePatch
  delete legacy.heroes[0].guideDate
  const converted = upgrade(legacy, data)
  assert.equal(converted.heroes[0].steam, h.steam)
  assert.equal(converted.heroes[0].guidePatch, '')
  assert.equal(converted.heroes[0].guideDate, '')
  assert.equal(validate(converted), '')
})
