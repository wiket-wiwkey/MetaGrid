import type { D1Database } from '@cloudflare/workers-types'
import { upgrade, validate, type Publication } from '../src/model.ts'
import defaults from '../src/defaults.json'

interface Env {
  DB: D1Database
  ADMIN_KEY?: string
}
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
const error = (message: string, status: number) => json({ message }, status)

async function run(req: Request, env: Env) {
  const path = new URL(req.url).pathname
  const read = path === '/api/catalog' && req.method === 'GET'
  const check = path === '/api/login' && req.method === 'POST'
  const write = path === '/api/catalog' && req.method === 'PUT'
  if (!read && !check && !write) return error('Неизвестный запрос.', 404)
  if (!read) {
    if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 20)
      return error('Задайте ADMIN_KEY длиной от 20 символов в настройках Worker.', 503)
    const auth = req.headers.get('Authorization')
    if (!auth || auth !== 'Bearer ' + env.ADMIN_KEY) return error('Неверный ключ редактора.', 401)
  }
  const db = env.DB
  if (read || check) {
    // Published content is a single, atomically replaced document.
    const exists = await db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='catalog'")
      .first()
    const row =
      exists &&
      (await db
        .prepare('SELECT version,body FROM catalog WHERE id=1')
        .first<{ version: number; body: string }>())
    const publication: Publication = row
      ? { version: row.version, data: upgrade(JSON.parse(row.body), defaults) }
      : { version: 0, data: defaults }
    if (check) return json(publication)
    const { patch, updated, heroes } = publication.data
    return json({
      version: publication.version,
      data: { patch, updated, heroes: heroes.filter((h) => h.visible) },
    })
  }
  if (!req.headers.get('content-type')?.startsWith('application/json')) return error('Требуется JSON.', 415)
  if (Number(req.headers.get('content-length')) > 1600000) return error('Слишком большой документ.', 413)
  const payload: Publication | null = await req.json().catch(() => null)
  if (!payload || !Number.isSafeInteger(payload.version) || payload.version < 0)
    return error('Некорректная версия.', 400)
  const { version, data } = payload
  const problem = validate(data)
  if (problem) return error(problem, 400)
  data.updated = new Date().toISOString().slice(0, 10)
  const body = JSON.stringify(data)
  await db.exec(
    'CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL)',
  )
  const result =
    version === 0
      ? await db.prepare('INSERT OR IGNORE INTO catalog VALUES(1,1,?)').bind(body).run()
      : await db
          .prepare('UPDATE catalog SET version=version+1,body=? WHERE id=1 AND version=?')
          .bind(body, version)
          .run()
  if (!result.meta.changes)
    return error('Мета уже изменилась в другом окне. Скачайте копию правок и обновите страницу.', 409)
  return json({ version: version + 1, data })
}
export default {
  async fetch(req: Request, env: Env) {
    try {
      return await run(req, env)
    } catch (e) {
      console.error(e)
      return error('База недоступна. Проверьте подключение D1 в Worker.', 503)
    }
  },
}
