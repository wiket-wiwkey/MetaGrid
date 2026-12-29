import Brand from './Brand'
import { HeroTile, Rank } from './HeroTile'
import Atmosphere, { type EffectMode } from './Atmosphere'
import { useEffect, useRef, useState, lazy, Suspense, type ReactNode, type MouseEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutGrid,
  Star,
  Settings,
  CircleHelp,
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Search,
  Layers,
  Check,
  Swords,
  Shield,
  ShieldPlus,
  BowArrow,
  Sword,
  HandHeart,
  ListOrdered,
  ArrowUp,
  BookOpen,
  ChartColumnIncreasing,
  Crosshair,
} from 'lucide-react'
import {
  attributes,
  icons,
  roles,
  tiers,
  explanations,
  art,
  heroTier,
  sortedRoles,
  tierFor,
  isMatch,
  ordered,
  otherPatch,
  type Guide,
  type Hero,
  type Publication,
} from './model'
import '@fontsource-variable/onest'
import '@fontsource/spectral/cyrillic-400-italic.css'
import '@fontsource/spectral/latin-400-italic.css'
import '@fontsource-variable/roboto-condensed'
import '@fontsource/spectral/latin-600.css'
import '@fontsource/spectral/cyrillic-600.css'
import './style.css'

const Admin = lazy(() => import('./Admin'))
const roleIcons = [LayoutGrid, Sword, Crosshair, Shield, HandHeart, ShieldPlus]
const pages = [
  { path: '/', name: 'Герои', Icon: LayoutGrid },
  { path: '/tiers', name: 'Тир-лист', Icon: ListOrdered },
  { path: '/favorites', name: 'Избранное', Icon: Star },
]
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem('dp-' + key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('dp-' + key, JSON.stringify(value))
    } catch {}
  }, [key, value])
  return [value, setValue] as const
}
function fallback(img: HTMLImageElement, src: string) {
  if (img.getAttribute('src') === src) img.hidden = true
  else img.src = src
}
function GuideLink({ guide, current }: { guide: Guide; current: string }) {
  const patch = guide.patch.trim()
  const mismatch = otherPatch(patch, current)
  return (
    <a
      className={'action guide' + (mismatch ? ' different' : '')}
      href={guide.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <BookOpen />
      <span>
        Гайд в Steam
        <small>
          {roles[guide.role] && <em className="guideRole">{roles[guide.role]} ·</em>}
          {patch ? 'Патч ' + patch : 'Патч не указан'}
          {guide.date && (
            <>
              {' '}
              · <time dateTime={guide.date}>{guide.date.split('-').reverse().join('.')}</time>
            </>
          )}
          {mismatch && <strong>Сейчас {current}</strong>}
        </small>
      </span>
      <ArrowUpRight />
    </a>
  )
}
function Dialog({ close, title, children }: { close: () => void; title: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
      aria-label={title}
    >
      <div className="modal">
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Attribute({ id }: { id: number }) {
  return (
    <>
      <img className="attribute" alt="" src={'/icons/' + icons[id] + '.png'} />
      {attributes[id]}
    </>
  )
}
function Load() {
  const [publication, set] = useState<Publication>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    fetch('/api/catalog', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error()
        set(await r.json())
      })
      .catch(async () => {
        fail(true)
        set({ version: 0, data: (await import('./defaults.json')).default })
      })
  }, [])
  if (!publication)
    return (
      <div className="empty" role="status">
        Загрузка героев…
      </div>
    )

  return <App publication={publication} failed={failed} />
}
function App({ publication, failed }: { publication: Publication; failed: boolean }) {
  const { data } = publication
  const [path, to] = useState(location.pathname)
  const [role, pickRole] = useState(0)
  const [tierRole, pickTierRole] = useState(1)
  const [query, search] = useState('')
  const [tier, pickTier] = useState('')
  const [modal, open] = useState('')
  const [dropdown, show] = useState(false)
  const [favorites, setFavorites] = useStored<string[]>('favorites', [])
  const [compact, resize] = useStored('compact', false)
  const [names, toggleNames] = useStored('names', true)
  const [badges, toggleBadges] = useStored('badges', true)
  const [effects, setEffects] = useStored<EffectMode>('effects', 'on')
  const input = useRef<HTMLInputElement>(null)
  const selector = useRef<HTMLDivElement>(null)
  const list = ordered(data.heroes)
  const detail = path.startsWith('/hero/')
  const hero = list.find((h) => path === '/hero/' + h.id)
  const page = pages.find((p) => p.path === (detail ? history.state?.from : path)) ?? pages[0]
  const saved = page.path === '/favorites'
  const byTier = page.path === '/tiers'
  const activeRole = byTier ? tierRole : role
  const visible = byTier
    ? list.filter((h) => heroTier(h, tierRole))
    : saved
      ? list.filter((h) => favorites.includes(h.id))
      : list
  const matching = visible.filter((h) => isMatch(h, activeRole, tier, query))
  const selected = new Set(matching)
  const filtering = byTier ? !!(tier || query) : !!(role || tier || query)
  const groups = (byTier ? tiers : attributes)
    .map((label, i) => ({
      label,
      i,
      heroes: visible.filter((h) => (byTier ? tierFor(h, tierRole) === label : h.attr === i)),
    }))
    .filter((g) => g.heroes.length)
  const all = groups.flatMap((g) => g.heroes)
  const sequence = hero && selected.has(hero) ? all.filter((h) => selected.has(h)) : all
  const index = sequence.findIndex((h) => h.id === hero?.id)
  useEffect(() => {
    history.scrollRestoration = 'manual'
    function back() {
      to(location.pathname)
      show(false)
      open('')
      requestAnimationFrame(() => window.scrollTo(0, history.state?.y ?? 0))
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        show(false)
        if (document.activeElement === input.current) input.current?.blur()
      }
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !document.querySelector('dialog') &&
        input.current &&
        document.activeElement !== input.current
      ) {
        e.preventDefault()
        input.current.focus()
      }
    }
    function outside(e: Event) {
      if (!selector.current?.contains(e.target as Node)) show(false)
    }
    window.addEventListener('popstate', back)
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      window.removeEventListener('popstate', back)
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [])
  useEffect(() => {
    document.title = hero
      ? hero.name + ' · metagrid'
      : byTier
        ? 'Тир-лист · metagrid'
        : saved
          ? 'Избранное · metagrid'
          : 'metagrid'
  }, [path])
  function reset() {
    search('')
    pickRole(0)
    pickTier('')
  }
  function go(e: MouseEvent<HTMLAnchorElement>) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const url = e.currentTarget.pathname
    if (url.startsWith('/hero/')) {
      if (detail) history.replaceState(history.state, '', url)
      else {
        history.replaceState({ y: scrollY }, '', path)
        history.pushState({ from: page.path }, '', url)
      }
    } else {
      if (detail && history.state?.from === url && e.currentTarget.classList.contains('back'))
        return history.back()
      reset()
      if (url !== path) history.pushState({}, '', url)
    }
    to(url)
    show(false)
    window.scrollTo(0, 0)
  }
  function star(h: Hero, full = false) {
    const fav = favorites.includes(h.id)
    const label = fav ? 'Убрать из избранного' : 'В избранное'
    return (
      <button
        aria-pressed={fav}
        title={label}
        aria-label={label + ' · ' + h.name}
        className={'star ' + (full ? 'full ' : '') + (fav ? 'gold' : '')}
        onClick={() => setFavorites(fav ? favorites.filter((id) => id !== h.id) : [...favorites, h.id])}
      >
        <Star fill={fav ? 'currentColor' : 'none'} />
        {full && label}
      </button>
    )
  }
  function card(h: Hero) {
    return (
      <HeroTile key={h.id} h={h} role={activeRole} muted={!selected.has(h)} badges={badges} go={go}>
        {star(h)}
      </HeroTile>
    )
  }
  const emptySaved = saved && !visible.length
  const unknown = detail ? !hero : !pages.some((p) => p.path === path)
  return (
    <>
      <div className="backdrop" aria-hidden="true">
        <Atmosphere key={effects} mode={effects} />
      </div>
      <header>
        <div className="wrap header-inner">
          <Brand />
          <nav>
            {pages.map(({ path: url, name, Icon }) => (
              <a
                href={url}
                key={url}
                aria-current={page.path === url ? 'page' : undefined}
                className={page.path === url ? 'current' : ''}
                onClick={go}
              >
                <Icon />
                {name}
              </a>
            ))}
          </nav>
          <div className="tools">
            <button onClick={() => open('info')} aria-label="О мете">
              <CircleHelp />
              <span>О мете</span>
            </button>
            <button onClick={() => open('settings')} title="Настройки сетки" aria-label="Настройки сетки">
              <Settings />
            </button>
          </div>
        </div>
      </header>
      {failed && <div className="warning">Нет связи с сервером. Показана стартовая подборка.</div>}
      {unknown ? (
        <div className="empty">
          <h2>Страница не найдена</h2>
          <a href="/" className="action" onClick={go}>
            К героям
          </a>
        </div>
      ) : hero ? (
        <main className={'profile attr-' + hero.attr} key={hero.id}>
          <div className="wrap">
            <div className="line profileNav">
              <a className="back" onClick={go} href={page.path}>
                <ArrowLeft />
                {page.path === '/' ? 'Все герои' : page.name}
              </a>
              {sequence.length > 1 && index !== -1 && (
                <div className="arrows">
                  {[-1, 1].map((offset) => {
                    const h = sequence[(index + offset + sequence.length) % sequence.length]
                    return (
                      <a
                        key={offset}
                        title={h.name}
                        aria-label={(offset === 1 ? 'Следующий' : 'Предыдущий') + ' герой'}
                        href={'/hero/' + h.id}
                        onClick={go}
                      >
                        {offset === 1 ? <ChevronRight /> : <ChevronLeft />}
                      </a>
                    )
                  })}
                </div>
              )}
            </div>
            <div className="bio">
              <div className="art">
                <img
                  src={art(hero)}
                  alt={hero.name}
                  onError={(e) => fallback(e.currentTarget, '/art/' + hero.id + '.png')}
                />
              </div>
              <div className="story">
                <div className="eyebrow">
                  <Attribute id={hero.attr} />
                </div>
                <h1>
                  {hero.name.includes(' ') ? (
                    <>
                      {hero.name.slice(0, hero.name.lastIndexOf(' '))} <em>{hero.name.split(' ').pop()}</em>
                    </>
                  ) : (
                    hero.name
                  )}
                </h1>
                <div className="roleNames">
                  {sortedRoles(hero).map((r) => {
                    const Icon = roleIcons[r]
                    return (
                      <span key={r}>
                        <Icon />
                        {roles[r]}
                        {tierFor(hero, r) && <Rank tier={tierFor(hero, r)} />}
                      </span>
                    )
                  })}
                </div>
                <p>{hero.description}</p>
                <div className="parameters">
                  <div>
                    <small>Тип атаки</small>
                    <span>
                      {hero.melee ? <Swords /> : <BowArrow />}
                      {hero.melee ? 'Ближний бой' : 'Дальний бой'}
                    </span>
                  </div>
                  <div>
                    <small>Сложность</small>
                    <span className="diamonds" aria-label={hero.complexity + ' из 3'}>
                      {[1, 2, 3].map((n) => (
                        <i key={n} className={n <= hero.complexity ? 'filled' : ''} />
                      ))}
                    </span>
                  </div>
                </div>
                <div className="links">
                  {hero.tracker && (
                    <a className="action" href={hero.tracker} target="_blank" rel="noopener noreferrer">
                      <ChartColumnIncreasing />
                      Dota2ProTracker
                      <ArrowUpRight />
                    </a>
                  )}
                  {star(hero, true)}
                </div>
                {hero.guides.length > 0 && (
                  <div className="guides">
                    {hero.guides.map((guide, i) => (
                      <GuideLink key={i} guide={guide} current={data.patch} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      ) : (
        <main
          aria-label={page.name}
          className={'catalog' + (compact ? ' compact' : '') + (names ? '' : ' unnamed')}
        >
          <div className="wrap">
            <div className="bar">
              <label className="search">
                <Search />
                <input
                  placeholder="Поиск героя"
                  aria-label="Поиск героя"
                  ref={input}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && matching.length === 1) {
                      document.querySelector<HTMLAnchorElement>('.tile:not(.dimmed) a')?.click()
                    }
                  }}
                />
                {query ? (
                  <button aria-label="Очистить поиск" onClick={() => search('')}>
                    <X />
                  </button>
                ) : (
                  <kbd>/</kbd>
                )}
              </label>
              <div
                className="rolebar"
                role="group"
                aria-label={byTier ? 'Позиция тир-листа' : 'Фильтр по позиции'}
              >
                {roles.map((name, i) => {
                  if (!i) return null
                  const Icon = roleIcons[i]
                  return (
                    <button
                      key={i}
                      type="button"
                      title={name}
                      aria-label={name}
                      aria-pressed={byTier ? tierRole === i : role === i}
                      onClick={() => (byTier ? pickTierRole(i) : pickRole(role === i ? 0 : i))}
                    >
                      <Icon />
                      <span>{name}</span>
                    </button>
                  )
                })}
              </div>
              <div ref={selector} className="selector">
                <button className="select" aria-expanded={dropdown} onClick={() => show(!dropdown)}>
                  <Layers />
                  {tier ? 'Тир ' + tier : 'Все тиры'}
                  <ChevronDown />
                </button>
                {dropdown && (
                  <div className="menu">
                    {['', ...tiers].map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          pickTier(t)
                          show(false)
                        }}
                      >
                        {t && <Rank tier={t} />}
                        {t ? explanations[tiers.indexOf(t)] : 'Все тиры'}
                        {tier === t && <Check />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {visible.length > 0 ? (
              <div className={'groups' + (byTier ? ' tiers' : '')}>
                {groups.map(({ label, i, heroes }) => (
                  <section key={label} className={byTier ? 'tier-' + label : 'attr-' + i}>
                    <h2>
                      <span className="heading">
                        {byTier ? (
                          <>
                            <Rank tier={label} />
                            {explanations[i]}
                          </>
                        ) : (
                          <Attribute id={i} />
                        )}
                      </span>
                      <b />
                      <span className="count">
                        {filtering ? heroes.filter((h) => selected.has(h)).length + '/' : ''}
                        {heroes.length}
                      </span>
                    </h2>
                    <div className="tiles">{heroes.map(card)}</div>
                  </section>
                ))}
              </div>
            ) : (
              <div className="empty">
                {emptySaved ? <Star /> : <Search />}
                <h2>
                  {emptySaved
                    ? 'В избранном пока пусто'
                    : byTier
                      ? 'Тир-лист пока пуст'
                      : 'В сетке пока нет героев'}
                </h2>
                <p>
                  {emptySaved
                    ? 'Нажмите на звезду на карточке или странице героя.'
                    : byTier
                      ? 'Для позиции «' +
                        roles[tierRole] +
                        '» пока не указан ни один тир. Выберите другую позицию.'
                      : 'Автор пока не опубликовал подборку.'}
                </p>
                {emptySaved ? (
                  <a className="action" href="/" onClick={go}>
                    Все герои
                  </a>
                ) : null}
              </div>
            )}
          </div>
        </main>
      )}
      <footer>
        <div className="wrap line">
          <span>Dota 2 и изображения героев принадлежат Valve Corporation.</span>
          <button onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}>
            Наверх
            <ArrowUp />
          </button>
        </div>
      </footer>
      {modal === 'info' && (
        <Dialog title="О мете" close={() => open('')}>
          <p>
            Авторская подборка для патча {data.patch}. Буква на портрете показывает приоритет героя на
            выбранной позиции. В каждой группе герои расположены по алфавиту.
          </p>
          {tiers.map((t, i) => (
            <div className="explanation" key={t}>
              <Rank tier={t} />
              {explanations[i]}
            </div>
          ))}
          <p>
            На главной фильтры затемняют остальных героев. Нажмите на выбранную позицию ещё раз, чтобы
            снять фильтр. В тир-листе показана только одна выбранная позиция: переключайте позиции, чтобы
            увидеть оценку героев для каждой из них. Наведите курсор на героя для краткого описания или
            откройте его страницу. Избранное хранится в этом браузере.
          </p>
        </Dialog>
      )}
      {modal === 'settings' && (
        <Dialog title="Настройки сетки" close={() => open('')}>
          <label>
            Компактный вид
            <input type="checkbox" checked={compact} onChange={() => resize(!compact)} />
          </label>
          <label>
            Имена героев
            <input type="checkbox" checked={names} onChange={() => toggleNames(!names)} />
          </label>
          <label>
            Обозначения тиров
            <input type="checkbox" checked={badges} onChange={() => toggleBadges(!badges)} />
          </label>
          <label className="effects">
            Фоновые эффекты
            <select value={effects} onChange={(e) => setEffects(e.target.value as EffectMode)}>
              <option value="on">Всегда включены</option>
              <option value="auto">Как в системе</option>
              <option value="off">Выключены</option>
            </select>
          </label>
        </Dialog>
      )}
    </>
  )
}
const editorPage = location.pathname === '/admin' || location.pathname === '/admin/'
createRoot(document.getElementById('root')!).render(
  editorPage ? (
    <Suspense>
      <Admin />
    </Suspense>
  ) : (
    <Load />
  ),
)
