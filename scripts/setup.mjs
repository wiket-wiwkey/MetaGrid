import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

try {
  writeFileSync('.dev.vars', 'ADMIN_KEY=' + randomBytes(32).toString('hex') + '\n', {
    flag: 'wx',
    mode: 0o600,
  })
  console.log('Ключ для локального /admin создан. Скопируйте значение после ADMIN_KEY= из .dev.vars.')
} catch (e) {
  if (e.code !== 'EEXIST') throw e
  console.log('Файл .dev.vars уже есть. Его содержимое сохранено без изменений.')
}
