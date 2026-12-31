import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import crops from './crops.json'
import { HeroPeek } from './HeroTile'
import {
  MATCHUP_WINDOW_DAYS,
  MIN_GAMES,
  bucketFor,
  formatDelta,
  matchupsFor,
  plural,
  type MatchupEntry,
} from './matchups'
import { portrait, roles, sortedRoles, type Hero } from './model'

function fallback(img: HTMLImageElement, src: string) {
  if (img.getAttribute('src') === src) img.hidden = true
  else img.src = src
}
function HeroFace({ hero, small }: { hero: Hero; small?: boolean }) {
  return (
    <span className={'matchupFace' + (small ? ' small' : '')}>
      <img
        src={portrait(hero)}
        alt=""
        loading="lazy"
        style={{
          objectPosition: hero.portrait ? 'center' : (crops[hero.id as keyof typeof crops] ?? 50) + '% center',
        }}
        onError={(e) => fallback(e.currentTarget, '/heroes/' + hero.id + '.png')}
      />
    </span>
  )
}
const positionLabel = (role: number) => `Позиция ${role} · ${roles[role]}`
const modeLabels = {
  good: { synergy: 'С кем хорош', enemy: 'Против кого хорош' },
  bad: { synergy: 'С кем плох', enemy: 'Против кого плох' },
}

function MatchupHero({
  hero,
  currentHero,
  entry,
  side,
  position,
  go,
}: {
  hero: Hero
  currentHero: Hero
  entry: MatchupEntry
  side: 'synergy' | 'enemy'
  position: number
  go: (e: MouseEvent<HTMLAnchorElement>) => void
}) {
  const anchor = useRef<HTMLAnchorElement>(null)
  const timer = useRef(0)
  const [active, setActive] = useState(false)
  const [show, setShow] = useState(false)
  const positions = entry.positions.length
    ? entry.positions
    : position
      ? [{ role: position, matches: entry.matches }]
      : []
  const tipID = `matchup-tip-${side}-${entry.id}`
  const positionsText = positions
    .map(
      (p) =>
        `${positionLabel(p.role)}, ${p.matches} ${plural(p.matches, 'матч', 'матча', 'матчей')}`,
    )
    .join('; ')
  const context = side === 'synergy' ? 'синергия с ' : 'матчап против '
  const label =
    `${hero.name}: ${context}${currentHero.name}` +
    (positionsText ? `, ${positionsText}` : '') +
    `, ${formatDelta(entry.delta)} п.п. к винрейту, ${entry.matches} ${plural(entry.matches, 'матч', 'матча', 'матчей')} по D2PT`

  function hide() {
    window.clearTimeout(timer.current)
    timer.current = 0
    setActive(false)
    setShow(false)
  }
  useEffect(() => {
    if (!active) return
    timer.current = window.setTimeout(() => {
      timer.current = 0
      setShow(true)
    }, 225)
    const close = () => {
      window.clearTimeout(timer.current)
      timer.current = 0
      setActive(false)
      setShow(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('scroll', close, { passive: true })
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
    return () => {
      window.clearTimeout(timer.current)
      timer.current = 0
      window.removeEventListener('keydown', key)
      window.removeEventListener('scroll', close)
      window.removeEventListener('resize', close)
      window.removeEventListener('blur', close)
    }
  }, [active])

  return (
    <>
      <a
        ref={anchor}
        className="matchupHero"
        href={'/hero/' + entry.id}
        aria-label={label}
        aria-describedby={show ? tipID : undefined}
        onClick={go}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'touch') setActive(true)
        }}
        onPointerLeave={hide}
        onPointerDown={hide}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) setActive(true)
        }}
        onBlur={hide}
      >
        <HeroFace hero={hero} />
        <b className={'matchupDelta ' + (entry.delta >= 0 ? 'pos' : 'neg')}>{formatDelta(entry.delta)}</b>
        <span className="matchupName">{hero.name}</span>
      </a>
      {show && anchor.current && (
        <HeroPeek hero={hero} role={0} anchor={anchor.current} id={tipID}>
          <div className="peekMatch">
            <div className="peekMatchTop">
              <span>
                {side === 'synergy' ? 'Синергия' : 'Матчап'} · {currentHero.name}
              </span>
              <b className={'matchupDelta ' + (entry.delta >= 0 ? 'pos' : 'neg')}>
                {formatDelta(entry.delta)}
              </b>
            </div>
            <div className="peekMatchMeta">
              {entry.matches} {plural(entry.matches, 'матч', 'матча', 'матчей')} ·{' '}
              {formatDelta(entry.delta)} п.п. к винрейту
            </div>
            {positions.length > 0 && (
              <div className="peekPosBlock">
                <span className="peekPosLabel">
                  {side === 'synergy' ? 'Позиция героя в синергии' : 'Позиция героя в матчапе'}
                </span>
                <div className="peekPosList">
                  {positions.map((p, i) => (
                    <span key={p.role} className={'peekPosChip' + (i === 0 ? ' primary' : '')}>
                      {positionLabel(p.role)}
                      <small>
                        {p.matches} {plural(p.matches, 'матч', 'матча', 'матчей')}
                      </small>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </HeroPeek>
      )}
    </>
  )
}

export default function Matchups({
  hero,
  heroes,
  go,
}: {
  hero: Hero
  heroes: Hero[]
  go: (e: MouseEvent<HTMLAnchorElement>) => void
}) {
  const heroRoles = sortedRoles(hero)
  const [role, setRole] = useState(heroRoles[0] ?? 0)
  const [position, setPosition] = useState(0)
  const [mode, setMode] = useState<'good' | 'bad'>('good')
  const active = heroRoles.includes(role) ? role : (heroRoles[0] ?? 0)
  const roleData = matchupsFor(hero.id, active)
  const data = bucketFor(hero.id, active, position)
  const available = data && data.games >= MIN_GAMES ? data : undefined
  const byId = new Map(heroes.map((h) => [h.id, h]))
  const games = data?.games ?? roleData?.all.games ?? 0
  const gamesLabel = games.toLocaleString('ru-RU')
  const labels = modeLabels[mode]
  // A teammate cannot share the hero's own position, so show all synergy positions in that case.
  const synergyFallback = !!(position && position === active && roleData)
  const synergySource = synergyFallback ? roleData?.all : available
  const synergyLabel = labels.synergy + (synergyFallback ? ' · все поз.' : '')

  function list(entries: MatchupEntry[], side: 'synergy' | 'enemy') {
    if (!entries.length)
      return (
        <div className="matchupNone">
          Мало матчей
          <small>для выборки</small>
        </div>
      )
    return (
      <div className="matchupList">
        {entries.slice(0, 5).map((entry) => {
          const other = byId.get(entry.id)
          if (!other) return null
          return (
            <MatchupHero
              key={entry.id}
              hero={other}
              currentHero={hero}
              entry={entry}
              side={side}
              position={side === 'synergy' && synergyFallback ? 0 : position}
              go={go}
            />
          )
        })}
      </div>
    )
  }

  return (
    <section className="matchups" aria-label={'Противостояния ' + hero.name}>
      <div className="matchupsHead">
        <h2>Противостояния</h2>
        <label className="matchupRole">
          <span className="srOnly">Позиция героя</span>
          <select
            value={active}
            aria-label="Позиция героя"
            disabled={heroRoles.length < 2}
            onChange={(e) => setRole(Number(e.target.value))}
          >
            {heroRoles.map((r) => (
              <option key={r} value={r}>
                {roles[r]}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
      </div>

      <div className="matchupControls">
        <div className="matchupMode" role="group" aria-label="Хорошие или плохие пары">
          <button
            type="button"
            className="good"
            aria-pressed={mode === 'good'}
            onClick={() => setMode('good')}
          >
            Хорош
          </button>
          <button
            type="button"
            className="bad"
            aria-pressed={mode === 'bad'}
            onClick={() => setMode('bad')}
          >
            Плох
          </button>
        </div>
        <label className="matchupRole matchupOther">
          <span className="srOnly">Позиция напарника или противника</span>
          <select
            value={position}
            aria-label="Позиция напарника или противника"
            onChange={(e) => setPosition(Number(e.target.value))}
          >
            <option value={0}>Любая позиция</option>
            {[1, 2, 3, 4, 5].map((p) => (
              <option key={p} value={p}>
                {positionLabel(p)}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
      </div>

      {available ? (
        <div className="matchupSides">
          <div className="matchupSide">
            <div className="matchupLabel">{synergyLabel}</div>
            {list(
              synergySource
                ? mode === 'good'
                  ? synergySource.synergyGood
                  : synergySource.synergyBad
                : [],
              'synergy',
            )}
          </div>
          <div className="matchupSide">
            <div className="matchupLabel">{labels.enemy}</div>
            {list(mode === 'good' ? available.enemyGood : available.enemyBad, 'enemy')}
          </div>
        </div>
      ) : (
        <div className="matchupEmpty" role="status">
          <strong>Мало игр для выборки</strong>
          <span>
            {data
              ? `На позиции «${roles[active]}» сыграно ${games} ${plural(games, 'игра', 'игры', 'игр')} — нужно минимум ${MIN_GAMES}.`
              : 'По этой позиции пока нет статистики Dota2ProTracker.'}
          </span>
        </div>
      )}

      <div className="matchupsFoot">
        <span>
          D2PT · {MATCHUP_WINDOW_DAYS} дней
          {data ? ` · ${gamesLabel} ${plural(games, 'игра', 'игры', 'игр')}` : ''}
        </span>
        <a href={hero.tracker} target="_blank" rel="noopener noreferrer">
          Dota2ProTracker
          <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}
