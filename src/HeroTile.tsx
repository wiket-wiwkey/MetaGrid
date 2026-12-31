import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  art,
  heroTier,
  highlightedRoles,
  icons,
  portrait,
  roles,
  sortedRoles,
  tierFor,
  type Hero,
} from './model'
import crops from './crops.json'

export function Rank({ tier }: { tier: string }) {
  if (!tier) return null
  return (
    <span className={'rank rank-' + tier} aria-label={'Тир ' + tier}>
      {tier}
    </span>
  )
}
export function HeroPeek({
  hero: h,
  role,
  anchor,
  id,
  children,
}: {
  hero: Hero
  role: number
  anchor: HTMLElement
  id: string
  children?: ReactNode
}) {
  const popup = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = popup.current!
    const a = anchor.getBoundingClientRect()
    const { width: w, height: height } = box.getBoundingClientRect()
    const width = document.documentElement.clientWidth
    let x = a.right + 14
    let y = a.y + (a.height - height) * 0.5
    if (x + w > width - 12) {
      x = a.left - w - 14
      if (x < 12) {
        x = Math.min(width - w - 12, Math.max(12, a.x + (a.width - w) * 0.5))
        y = a.y > height + 14 ? a.y - height - 12 : a.bottom + 12
      }
    }
    box.style.left = x + 'px'
    box.style.top = Math.max(10, Math.min(innerHeight - height - 10, y)) + 'px'
  }, [h, role, anchor, children])
  const tier = heroTier(h, role)
  const current = highlightedRoles(h, role)
  return createPortal(
    <div role="tooltip" id={id} ref={popup} className={'peek attr-' + h.attr}>
      <div className="peek-top">
        <img className="peek-art" alt="" src={art(h)} onError={(e) => (e.currentTarget.hidden = true)} />
        <div className="peek-title">
          <Rank tier={tier} />
          <img alt="" className="attribute" src={'/icons/' + icons[h.attr] + '.png'} />
        </div>
        <strong>{h.name}</strong>
      </div>
      <div className="peek-body">
        <div className="peekRoles">
          {sortedRoles(h).map((r) => (
            <span key={r} className={current.includes(r) ? 'current' : ''}>
              {roles[r]}
              <Rank tier={tierFor(h, r)} />
            </span>
          ))}
        </div>
        {h.summary.trim() && <p>{h.summary}</p>}
        {children && <div className="peekExtra">{children}</div>}
      </div>
    </div>,
    document.body,
  )
}

interface Props {
  h: Hero
  role: number
  muted: boolean
  badges: boolean
  go: (e: MouseEvent<HTMLAnchorElement>) => void
  children: ReactNode
}
export function HeroTile({ h, role, muted, badges, go, children }: Props) {
  const anchor = useRef<HTMLElement>(null)
  const timer = useRef(0)
  const [active, setActive] = useState(false)
  const [show, setShow] = useState(false)
  const tier = heroTier(h, role)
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
    <article
      ref={anchor}
      className={'tile' + (muted ? ' dimmed' : '')}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setActive(true)
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => {
        if (e.target.matches(':focus-visible')) setActive(true)
      }}
      onBlur={hide}
    >
      <a
        href={'/hero/' + h.id}
        onClick={go}
        aria-label={tier ? h.name + ' · Тир ' + tier : h.name}
        aria-describedby={show ? 'tip-' + h.id : undefined}
      >
        <img
          style={{
            objectPosition: h.portrait ? 'center' : (crops[h.id as keyof typeof crops] ?? 50) + '% center',
          }}
          src={portrait(h)}
          onError={(e) => {
            const img = e.currentTarget
            if (img.getAttribute('src') === h.portrait) img.src = '/heroes/' + h.id + '.png'
            else img.hidden = true
          }}
          alt=""
          loading="lazy"
        />
        {badges && <Rank tier={tier} />}
        <span className="caption">{h.name}</span>
      </a>
      {children}
      {show && anchor.current && (
        <HeroPeek hero={h} role={role} anchor={anchor.current} id={'tip-' + h.id} />
      )}
    </article>
  )
}
