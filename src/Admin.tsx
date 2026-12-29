import Brand from './Brand'
import patchDates from './patchDates.json'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Download,
  Upload,
  LockKeyhole,
  EyeOff,
  Save,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  attributes,
  roles,
  tiers,
  matches,
  portrait,
  validate,
  upgrade,
  byName,
  heroTier,
  sortedRoles,
  tierFor,
  type Guide,
  type Hero,
  type Publication,
  type Catalog,
} from './model'
import './admin.css'

const releaseDate = (v: string) => {
  const version = v.trim().toLowerCase()
  return Object.hasOwn(patchDates, version) ? patchDates[version as keyof typeof patchDates] : ''
}

async function api(url: string, key: string, document?: Publication) {
  const res = await fetch('/api/' + url, {
    method: document ? 'PUT' : 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: document ? JSON.stringify(document) : undefined,
  })
  const json = await res.json()
  if (!res.ok) throw Error(json.message || 'Ошибка сервера')
  return json
}
export default function Admin() {
  const initial: Publication = { version: 0, data: { patch: '', updated: '', heroes: [] } }
  const [key, setKey] = useState('')
  const [editing, edit] = useState(initial)
  const [active, select] = useState('')
  const [query, filter] = useState('')
  const [notice, notify] = useState('')
  const [busy, wait] = useState(false)
  const [unpublished, dirty] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const { data } = editing
  const hero = data.heroes.find((h) => h.id === active)!
  useEffect(() => {
    document.title = 'Редактор · metagrid'
    function confirmExit(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    if (unpublished) window.addEventListener('beforeunload', confirmExit)
    return () => window.removeEventListener('beforeunload', confirmExit)
  }, [unpublished])
  function change(values: Partial<Catalog>) {
    edit({ ...editing, data: { ...data, ...values } })
    dirty(true)
    notify('')
  }
  function update(values: Partial<Hero>) {
    change({ heroes: data.heroes.map((h) => (h === hero ? { ...hero, ...values } : h)) })
  }
  function setTier(role: number, tier: string) {
    const roleTiers = { ...hero.roleTiers }
    if (tier) roleTiers[role] = tier
    else delete roleTiers[role]
    update({ roleTiers })
  }
  function toggleRole(role: number) {
    if (hero.roles.includes(role)) {
      const roleTiers = { ...hero.roleTiers }
      delete roleTiers[role]
      update({
        roles: hero.roles.filter((r) => r !== role),
        roleTiers,
        guides: hero.guides.filter((g) => g.role !== role),
      })
    } else {
      update({ roles: [...hero.roles, role].sort((a, b) => a - b) })
    }
  }
  function addGuide(role: number) {
    update({ guides: [...hero.guides, { role, url: '', patch: '', date: '' }] })
  }
  function changeGuide(index: number, values: Partial<Guide>) {
    update({ guides: hero.guides.map((g, i) => (i === index ? { ...g, ...values } : g)) })
  }
  function removeGuide(index: number) {
    update({ guides: hero.guides.filter((_, i) => i !== index) })
  }
  function backup() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = 'metagrid-' + data.patch + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  async function restore(imported?: File) {
    if (!imported) return
    try {
      if (imported.size > 3000000) throw Error('Файл слишком большой.')
      const catalog = upgrade(JSON.parse(await imported.text()), (await import('./defaults.json')).default)
      const error = validate(catalog)
      if (error) throw Error(error)
      if (
        !confirm(
          'Заменить текущий черновик данными из файла? Для сохранения понадобится нажать «Опубликовать».',
        )
      )
        return
      change(catalog)
      select(catalog.heroes[0].id)
      filter('')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Не удалось прочитать файл.')
    }
  }
  async function submit(password?: string) {
    notify('')
    wait(true)
    try {
      if (password !== undefined) {
        const loaded: Publication = await api('login', password)
        edit(loaded)
        select([...loaded.data.heroes].sort(byName)[0].id)
        setKey(password)
      } else {
        const error = validate(data)
        if (error) throw Error(error)
        const pub = await api('catalog', key, editing)
        edit(pub)
        dirty(false)
        notify('Изменения опубликованы')
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Ошибка соединения. Повторите попытку.')
    } finally {
      wait(false)
    }
  }
  function input(
    label: string,
    field: 'name' | 'aliases' | 'tracker' | 'portrait' | 'art',
    placeholder = '',
  ) {
    return (
      <label>
        {label}
        <input
          value={hero[field]}
          placeholder={placeholder}
          onChange={(e) => update({ [field]: e.target.value })}
        />
      </label>
    )
  }
  if (!key)
    return (
      <main className="admin login">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault()
            submit(String(new FormData(e.currentTarget).get('key')).trim())
          }}
        >
          <Brand />
          <h2>Редактор меты</h2>
          <label>
            Ключ редактора
            <input name="key" type="password" autoComplete="current-password" required />
          </label>
          {notice && <p role="alert">{notice}</p>}
          <button className="action" disabled={busy}>
            <LockKeyhole />
            Войти
          </button>
          <a className="back" href="/">
            <ArrowLeft />К героям
          </a>
        </form>
      </main>
    )
  const results = data.heroes.filter((h) => matches(h, query)).sort(byName)
  const roleList = sortedRoles(hero)
  return (
    <main className="admin wrap">
      <div className="adminHead">
        <Brand newTab />
        <h2>Редактор меты</h2>
        <button onClick={backup}>
          <Download />
          Скачать JSON
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload />
          Импорт
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json"
          onChange={(e) => {
            restore(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <button onClick={() => location.reload()}>
          <LogOut />
          Выйти
        </button>
      </div>
      <div className="adminBar panel">
        <label>
          Патч
          <input
            aria-label="Патч"
            value={data.patch}
            maxLength={20}
            onChange={(e) => change({ patch: e.target.value })}
          />
        </label>
        <p role="status">
          {notice || (unpublished ? 'Есть неопубликованные изменения' : 'Версия ' + editing.version)}
        </p>
        <button className="action" disabled={busy || !unpublished} onClick={() => submit()}>
          <Save />
          {busy ? 'Публикация…' : 'Опубликовать'}
        </button>
      </div>
      <div className="workspace">
        <aside className="panel">
          <input
            type="search"
            aria-label="Поиск героя"
            placeholder="Поиск героя"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
          <div className="roster">
            {results.length === 0
              ? 'Нет совпадений'
              : results.map((h) => {
                  const rank = heroTier(h)
                  return (
                    <button
                      key={h.id}
                      type="button"
                      className={h === hero ? 'chosen' : ''}
                      onClick={() => select(h.id)}
                    >
                      <img src={portrait(h)} alt="" />
                      {h.name}
                      {!h.visible && <EyeOff />}
                      {rank && <span className={'rank rank-' + rank}>{rank}</span>}
                    </button>
                  )
                })}
          </div>
        </aside>
        <fieldset disabled={busy} className="panel editor">
          <div className="line">
            <h2>{hero.name}</h2>
            <label>
              <input
                type="checkbox"
                checked={hero.visible}
                onChange={() => update({ visible: !hero.visible })}
              />
              В сетке
            </label>
          </div>
          <div className="adminGrid">
            {input('Имя', 'name')}
            <label>
              Атрибут
              <select value={hero.attr} onChange={(e) => update({ attr: Number(e.target.value) })}>
                {attributes.map((a, i) => (
                  <option value={i} key={i}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
            {input('Псевдонимы через пробел', 'aliases')}
          </div>
          <div>
            <small>Позиции</small>
            <div className="choices">
              {roles.map((name, i) =>
                i === 0 ? null : (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={hero.roles.includes(i)}
                    onClick={() => toggleRole(i)}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
          </div>
          <div>
            <small>Тир по позициям</small>
            {roleList.length ? (
              <div className="roleTiers">
                {roleList.map((role) => {
                  const tier = tierFor(hero, role)
                  return (
                    <div className="roleTier" key={role}>
                      <b>{roles[role]}</b>
                      <div className="choices">
                        {tiers.map((t) => (
                          <button
                            key={t}
                            type="button"
                            title={'Тир ' + t}
                            aria-label={roles[role] + ': тир ' + t}
                            aria-pressed={tier === t}
                            onClick={() => setTier(role, tier === t ? '' : t)}
                          >
                            <span className={'rank rank-' + t}>{t}</span>
                          </button>
                        ))}
                        <button type="button" aria-pressed={!tier} onClick={() => setTier(role, '')}>
                          Без тира
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="hint">Сначала выберите хотя бы одну позицию.</p>
            )}
          </div>
          <label>
            Краткое описание при наведении
            <textarea
              rows={2}
              maxLength={240}
              placeholder="До 240 символов"
              value={hero.summary}
              onChange={(e) => update({ summary: e.target.value })}
            />
          </label>
          <label>
            Описание
            <textarea
              rows={6}
              value={hero.description}
              maxLength={8000}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>
          <div className="guideEditor">
            <small>Руководства по позициям</small>
            {roleList.length ? (
              roleList.map((role) => {
                const guides = hero.guides
                  .map((guide, index) => ({ guide, index }))
                  .filter(({ guide }) => guide.role === role)
                return (
                  <div className="guideRole" key={role}>
                    <div className="guideRoleHead">
                      <b>{roles[role]}</b>
                      <button type="button" className="ghost" onClick={() => addGuide(role)}>
                        <Plus />
                        Добавить руководство
                      </button>
                    </div>
                    {guides.length ? (
                      guides.map(({ guide, index }) => (
                        <div className="guideRow" key={index}>
                          <label className="guideUrl">
                            Ссылка в Steam
                            <input
                              placeholder="https://steamcommunity.com/sharedfiles/filedetails/?id=…"
                              value={guide.url}
                              onChange={(e) => {
                                const url = e.target.value.trim()
                                const firstLink = url && !guide.url && !guide.patch && !guide.date
                                changeGuide(
                                  index,
                                  firstLink
                                    ? { url, patch: data.patch, date: releaseDate(data.patch) }
                                    : { url },
                                )
                              }}
                            />
                          </label>
                          <label className="guidePatch">
                            Патч
                            <input
                              value={guide.patch}
                              placeholder="7.42a"
                              list="versions"
                              maxLength={20}
                              autoComplete="off"
                              onChange={(e) =>
                                changeGuide(index, {
                                  patch: e.target.value,
                                  date: releaseDate(e.target.value),
                                })
                              }
                            />
                          </label>
                          <label className="guideDate">
                            Дата выхода
                            <input
                              type="date"
                              value={guide.date}
                              onChange={(e) => changeGuide(index, { date: e.target.value })}
                            />
                          </label>
                          <button
                            type="button"
                            className="guideRemove"
                            title="Удалить руководство"
                            aria-label={'Удалить руководство · ' + roles[role]}
                            onClick={() => removeGuide(index)}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="hint">Руководств для этой позиции пока нет.</p>
                    )}
                  </div>
                )
              })
            ) : (
              <p className="hint">Сначала выберите хотя бы одну позицию.</p>
            )}
            <datalist id="versions">
              {Object.keys(patchDates).map((number) => (
                <option key={number} value={number} />
              ))}
            </datalist>
          </div>
          {input('Dota2ProTracker', 'tracker')}
          <details>
            <summary>Изображения, поиск и характеристики</summary>
            <div className="adminGrid">
              {input('Портрет в сетке', 'portrait', 'По умолчанию из архива')}
              {input('Изображение на странице', 'art', 'По умолчанию из архива')}
              <label>
                Тип атаки
                <select
                  value={hero.melee ? '1' : '0'}
                  onChange={(e) => update({ melee: e.target.value === '1' })}
                >
                  <option value="1">Ближний бой</option>
                  <option value="0">Дальний бой</option>
                </select>
              </label>
              <label>
                Сложность
                <select
                  value={hero.complexity}
                  onChange={(e) => update({ complexity: Number(e.target.value) })}
                >
                  {[1, 2, 3].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            </div>
          </details>
        </fieldset>
      </div>
    </main>
  )
}
