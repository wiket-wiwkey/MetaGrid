import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  MATCHUP_WINDOW_DAYS,
  MIN_GAMES,
  MIN_MATCHES,
  bucketFor,
  formatDelta,
  matchupsFor,
  plural,
} from '../src/matchups.ts'
import { bestRoles, highlightedRoles } from '../src/model.ts'

const catalog = JSON.parse(readFileSync(new URL('../src/defaults.json', import.meta.url)))
const raw = JSON.parse(readFileSync(new URL('../src/matchups.json', import.meta.url)))
const heroes = new Map(catalog.heroes.map((h) => [h.id, h]))

test('Статистика противостояний покрывает все позиции каталога', () => {
  assert.equal(raw.windowDays, 14)
  assert.equal(MATCHUP_WINDOW_DAYS, 14)
  assert.equal(raw.minGames, 100)
  assert.equal(raw.minMatches, 25)
  assert.equal(MIN_GAMES, 100)
  assert.equal(MIN_MATCHES, 25)
  let roles = 0
  for (const hero of catalog.heroes) {
    const data = raw.heroes[hero.id]
    assert.ok(data, 'нет героя ' + hero.id)
    for (const role of hero.roles) {
      const item = data[role]
      assert.ok(item, `нет позиции ${hero.id}:${role}`)
      assert.equal(typeof item.all.games, 'number')
      assert.ok(item.all.games >= 0)
      assert.deepEqual(Object.keys(item.p).map(Number).sort((a, b) => a - b), [1, 2, 3, 4, 5])
      for (const pos of [1, 2, 3, 4, 5]) {
        assert.equal(typeof item.p[pos].games, 'number')
        assert.ok(item.p[pos].games >= 0)
      }
      if (item.all.games < MIN_GAMES) {
        for (const bucket of [item.all, ...Object.values(item.p)]) {
          for (const key of ['sg', 'sb', 'eg', 'eb']) assert.deepEqual(bucket[key], [])
        }
      }
      roles++
    }
    assert.deepEqual(
      Object.keys(data).map(Number).sort((a, b) => a - b),
      [...hero.roles].sort((a, b) => a - b),
    )
  }
  assert.equal(roles, 218)
  assert.equal(matchupsFor('mars', 3), matchupsFor('mars', 3))
  assert.equal(matchupsFor('mars', 1), undefined)
  assert.equal(bucketFor('mars', 3, 0), matchupsFor('mars', 3)?.all)
  assert.equal(bucketFor('mars', 3, 4), matchupsFor('mars', 3)?.positions[4])
})

test('Пары в выборке существуют, набрали минимум матчей и отсортированы', () => {
  for (const hero of catalog.heroes) {
    for (const role of hero.roles) {
      const data = matchupsFor(hero.id, role)
      assert.ok(data)
      for (const [label, bucket, position] of [
        ['all', data.all, 0],
        ...Object.entries(data.positions).map(([pos, value]) => ['pos ' + pos, value, Number(pos)]),
      ]) {
        for (const [key, good] of [
          ['synergyGood', true],
          ['synergyBad', false],
          ['enemyGood', true],
          ['enemyBad', false],
        ]) {
          const rows = bucket[key]
          assert.ok(Array.isArray(rows))
          assert.ok(rows.length <= 6, `${hero.id}:${role} ${label} ${key}: ${rows.length}`)
          for (const entry of rows) {
            assert.ok(heroes.has(entry.id), `неизвестный герой ${entry.id} в ${hero.id}:${role}`)
            assert.ok(
              Number.isInteger(entry.matches) && entry.matches >= MIN_MATCHES,
              `${hero.id}:${role} ${label} ${key}`,
            )
            assert.equal(typeof entry.delta, 'number')
            assert.ok(Number.isFinite(entry.delta))
            assert.ok(good ? entry.delta > 0 : entry.delta < 0, `${hero.id}:${role} ${label} ${key} знак дельты`)
            assert.equal(entry.positions.length, 1, `${hero.id}:${role} ${label} ${key} одна позиция`)
            const pos = entry.positions[0]
            assert.ok(Number.isInteger(pos.role) && pos.role >= 1 && pos.role <= 5)
            assert.equal(pos.matches, entry.matches, `${hero.id}:${role} ${label} ${key} матчи позиции`)
            if (position) assert.equal(pos.role, position)
          }
          const deltas = rows.map((entry) => entry.delta)
          const sorted = [...deltas].sort((a, b) => (good ? b - a : a - b))
          assert.deepEqual(deltas, sorted, `${hero.id}:${role} ${label} ${key} порядок`)
        }
      }
    }
  }
  const mars = matchupsFor('mars', 3)
  assert.ok(mars)
  assert.equal(mars.all.synergyGood.length, 6)
  assert.equal(mars.all.synergyBad.length, 6)
  assert.equal(mars.all.enemyGood.length, 6)
  assert.equal(mars.all.enemyBad.length, 6)
  assert.ok(mars.all.synergyGood.some((entry) => entry.matches < 100))
  assert.equal(mars.positions[4].synergyGood.length, 6)
  assert.ok(mars.positions[4].enemyGood.every((entry) => entry.positions[0].role === 4))
  const abaddon = matchupsFor('abaddon', 1)
  assert.ok(abaddon)
  const bristleback = abaddon.all.synergyGood.find((entry) => entry.id === 'bristleback')
  assert.ok(bristleback)
  assert.equal(bristleback.matches, 39)
  assert.deepEqual(bristleback.positions, [{ role: 3, matches: 39 }])
  assert.ok(!abaddon.all.synergyGood.some((entry) => entry.id === 'elder_titan'))
  assert.equal(abaddon.positions[1].synergyGood.length, 0)
  assert.ok(abaddon.positions[3].synergyGood.some((entry) => entry.id === 'bristleback'))
  const naga = bucketFor('naga_siren', 5)
  assert.ok(naga && naga.games < MIN_GAMES)
  const naga4 = bucketFor('naga_siren', 5, 4)
  assert.ok(naga4 && naga4.games < MIN_GAMES && naga4.synergyGood.length === 0)
  const lina = matchupsFor('lina', 1)
  assert.ok(lina && lina.all.games < MIN_GAMES)
})

test('Подсветка лучшей позиции работает и без выбранного фильтра', () => {
  const mars = heroes.get('mars')
  assert.deepEqual(bestRoles(mars), [3])
  assert.deepEqual(highlightedRoles(mars, 0), [3])
  assert.deepEqual(highlightedRoles(mars, 3), [3])
  const synthetic = {
    ...mars,
    roles: [1, 3, 4],
    roleTiers: { 1: 'B', 3: 'S', 4: 'S' },
  }
  assert.deepEqual(bestRoles(synthetic), [3, 4])
  assert.deepEqual(highlightedRoles(synthetic, 0), [3, 4])
  assert.deepEqual(highlightedRoles(synthetic, 1), [1])
  const untiered = {
    ...mars,
    roles: [1, 2, 3, 4, 5],
    roleTiers: {},
  }
  assert.deepEqual(bestRoles(untiered), [])
  assert.deepEqual(highlightedRoles(untiered, 0), [])
  assert.deepEqual(highlightedRoles(untiered, 3), [])
  const partial = {
    ...mars,
    roles: [1, 3, 4],
    roleTiers: { 3: 'S', 4: 'B' },
  }
  assert.deepEqual(bestRoles(partial), [3])
  assert.deepEqual(highlightedRoles(partial, 0), [3])
  assert.deepEqual(highlightedRoles(partial, 1), [3])
  assert.deepEqual(highlightedRoles(partial, 4), [4])
})

test('Формат винрейта и склонения', () => {
  assert.equal(formatDelta(12.15), '+12.2')
  assert.equal(formatDelta(0), '0.0')
  assert.equal(formatDelta(-8.9), '-8.9')
  assert.equal(plural(1, 'игра', 'игры', 'игр'), 'игра')
  assert.equal(plural(2, 'игра', 'игры', 'игр'), 'игры')
  assert.equal(plural(5, 'игра', 'игры', 'игр'), 'игр')
  assert.equal(plural(11, 'матч', 'матча', 'матчей'), 'матчей')
  assert.equal(plural(12, 'матч', 'матча', 'матчей'), 'матчей')
  assert.equal(plural(21, 'матч', 'матча', 'матчей'), 'матч')
  assert.equal(plural(84, 'игра', 'игры', 'игр'), 'игры')
  assert.equal(plural(11960, 'игра', 'игры', 'игр'), 'игр')
})
