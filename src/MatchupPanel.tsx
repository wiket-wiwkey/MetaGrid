import { useState, type MouseEvent } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import crops from './crops.json'
import { MIN_GAMES, formatDelta, matchupsFor, plural, type MatchupEntry } from './matchups'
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
  const active = heroRoles.includes(role) ? role : (heroRoles[0] ?? 0)
  const data = matchupsFor(hero.id, active)
  const available = data && data.games >= MIN_GAMES ? data : undefined
  const byId = new Map(heroes.map((h) => [h.id, h]))
  const games = data?.games ?? 0
  const gamesLabel = games.toLocaleString('ru-RU')
  const worst = available?.weak[0]
  const worstHero = worst ? byId.get(worst.id) : undefined

  const titleFor = (h: Hero, e: MatchupEntry) =>
    `${h.name}: ${formatDelta(e.delta)} п.п. к винрейту · ${e.matches} ${plural(e.matches, 'матч', 'матча', 'матчей')} по D2PT`

  function list(entries: MatchupEntry[]) {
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
            <a
              key={entry.id}
              className="matchupHero"
              href={'/hero/' + entry.id}
              title={titleFor(other, entry)}
              aria-label={titleFor(other, entry)}
              onClick={go}
            >
              <HeroFace hero={other} />
              <b className={'matchupDelta ' + (entry.delta >= 0 ? 'pos' : 'neg')}>{formatDelta(entry.delta)}</b>
              <span className="matchupName">{other.name}</span>
            </a>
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

      {available ? (
        <>
          <div className="matchupSides">
            <div className="matchupSide">
              <div className="matchupLabel">С кем хорош</div>
              {list(available.synergy)}
            </div>
            <div className="matchupSide">
              <div className="matchupLabel">Против кого хорош</div>
              {list(available.counter)}
            </div>
          </div>
          {worst && worstHero && (
            <div className="matchupWeak">
              <span>Хуже всего против</span>
              <a href={'/hero/' + worstHero.id} title={titleFor(worstHero, worst)} onClick={go}>
                <HeroFace hero={worstHero} small />
                <span>{worstHero.name}</span>
                <b className={'matchupDelta ' + (worst.delta >= 0 ? 'pos' : 'neg')}>
                  {formatDelta(worst.delta)}
                </b>
              </a>
            </div>
          )}
        </>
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
          D2PT{data ? ` · ${gamesLabel} ${plural(games, 'игра', 'игры', 'игр')}` : ''}
        </span>
        <a href={hero.tracker} target="_blank" rel="noopener noreferrer">
          Dota2ProTracker
          <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}
