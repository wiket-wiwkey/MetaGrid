import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MIN_GAMES, MIN_MATCHES, formatDelta, matchupsFor, plural } from '../src/matchups.ts'

const catalog = JSON.parse(readFileSync(new URL('../src/defaults.json', import.meta.url)))
const raw = JSON.parse(readFileSync(new URL('../src/matchups.json', import.meta.url)))
const heroes = new Map(catalog.heroes.map((h) => [h.id, h]))

test('Статистика противостояний покрывает все позиции каталога', () => {
  assert.equal(raw.minGames, 100)
  assert.equal(raw.minMatches, 100)
  assert.equal(MIN_GAMES, 100)
  assert.equal(MIN_MATCHES, 100)
  let roles = 0
  for (const hero of catalog.heroes) {
    const data = raw.heroes[hero.id]
    assert.ok(data, 'нет героя ' + hero.id)
    for (const role of hero.roles) {
      const item = data[role]
      assert.ok(item, `нет позиции ${hero.id}:${role}`)
      assert.equal(typeof item.games, 'number')
      assert.ok(item.games >= 0)
      if (item.games < MIN_GAMES) {
        assert.deepEqual(item.synergy, [])
        assert.deepEqual(item.counter, [])
        assert.deepEqual(item.weak, [])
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
})

test('Пары в выборке существуют, набрали минимум матчей и отсортированы', () => {
  for (const [heroId, roles] of Object.entries(raw.heroes)) {
    for (const [role, item] of Object.entries(roles)) {
      for (const key of ['synergy', 'counter', 'weak']) {
        const rows = item[key]
        assert.ok(Array.isArray(rows))
        assert.ok(rows.length <= 6, `${heroId}:${role} ${key}: ${rows.length}`)
        for (const [id, matches, delta] of rows) {
          assert.ok(heroes.has(id), `неизвестный герой ${id} в ${heroId}:${role}`)
          assert.ok(Number.isInteger(matches) && matches >= MIN_MATCHES, `${heroId}:${role} ${key}`)
          assert.equal(typeof delta, 'number')
          assert.ok(Number.isFinite(delta))
        }
        const deltas = rows.map((row) => row[2])
        const sorted = [...deltas].sort((a, b) => (key === 'weak' ? a - b : b - a))
        assert.deepEqual(deltas, sorted, `${heroId}:${role} ${key} порядок`)
      }
    }
  }
  assert.equal(matchupsFor('mars', 3)?.synergy.length, 6)
  assert.equal(matchupsFor('mars', 3)?.counter.length, 6)
  assert.ok((matchupsFor('mars', 3)?.weak.length ?? 0) >= 1)
  const naga = matchupsFor('naga_siren', 5)
  assert.ok(naga && naga.games < MIN_GAMES)
  const lina = matchupsFor('lina', 1)
  assert.ok(lina && lina.games < MIN_GAMES)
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
