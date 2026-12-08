// The HUD over the scene (BRIEF §4, §7, §9.4): the level of all levels, the stars the moves still earn, moves with the
// three-star limit, the goal (which marbles are still to sink), Undo and Restart, the four arrows around the body and
// the hand that teaches the first moves (§6). Plain DOM above the canvas; the text comes from src/i18n.

import type { MessageKey, Translate } from '../../i18n/contract.ts'
import { directions } from '../logic/geometry.ts'
import type { Direction } from '../logic/geometry.ts'
import type { Color } from '../logic/rules.ts'
import { arrowGap, arrowSize, marbleMarks, palette } from './scene.ts'
import type { BodyLayout } from './scene.ts'
import './hud.css'

// Line icons from Lucide (ISC licence, https://lucide.dev), like the shell's. Fixed markup only.
const iconPaths = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  star:
    '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  pointer:
    '<path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1"/><path d="M10 9.5V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
} as const

function icon(name: keyof typeof iconPaths): SVGSVGElement {
  const template = document.createElement('template')
  template.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${iconPaths[name]}</svg>`
  return template.content.firstElementChild as SVGSVGElement
}

const arrowLabels: Readonly<Record<Direction, MessageKey>> = {
  left: 'tipLeft',
  right: 'tipRight',
  up: 'tipUp',
  down: 'tipDown',
}

const offsets: Readonly<Record<Direction, readonly [number, number]>> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
}

/** One marble of the level's goal: it still has to reach its hole, or it already sank. */
export interface GoalMarble {
  color: Color
  sunk: boolean
}

export interface HudStatus {
  level: number
  levelCount: number
  moves: number
  /** The stars a win would earn with the moves made so far. */
  stars: 1 | 2 | 3
  goal: readonly GoalMarble[]
  /** Most moves that still earn three stars: the level's shortest solution. */
  threeStars: number
  canUndo: boolean
}

export interface HudActions {
  /** Whether the game took the tip (now or after the running animation). */
  tip(direction: Direction): boolean
  undo(): void
  restart(): void
}

export interface Hud {
  readonly element: HTMLElement
  show(status: HudStatus): void
  place(layout: BodyLayout): void
  /** The hand swipes over the body in `direction`; `pulseArrow` also pulses the arrow of that direction. */
  showHint(direction: Direction, pulseArrow: boolean): void
  hideHint(): void
  /** Writes every text again in the current language. */
  applyTexts(): void
}

export function createHud(text: Translate, actions: HudActions): Hud {
  const element = document.createElement('div')
  element.className = 'marble-hud'

  const status = document.createElement('p')
  status.className = 'marble-status'
  const heading = document.createElement('span')
  heading.className = 'marble-heading'
  const level = document.createElement('span')
  level.className = 'marble-level'
  const stars = document.createElement('span')
  stars.className = 'marble-stars'
  stars.setAttribute('role', 'img')
  const starIcons = [0, 1, 2].map(() => icon('star'))
  stars.append(...starIcons)
  heading.append(level, stars)
  const moves = document.createElement('span')
  moves.className = 'marble-moves'
  status.append(heading, moves)

  // The goal: one marble per colour, drawn with its mark (BRIEF §9.1); a sunk one turns into a tick in its colour.
  const goal = document.createElement('p')
  goal.className = 'marble-goal'
  goal.setAttribute('role', 'img')

  const button = (className: string, name: keyof typeof iconPaths, press: () => void) => {
    const control = document.createElement('button')
    control.type = 'button'
    control.className = className
    control.append(icon(name))
    control.addEventListener('click', press)
    return control
  }
  const undo = button('marble-button', 'undo', () => actions.undo())
  const restart = button('marble-button', 'restart', () => actions.restart())
  const buttons = document.createElement('div')
  buttons.className = 'marble-buttons'
  buttons.append(undo, restart)

  const arrows = new Map(
    directions.map((direction) => {
      const arrow = button('marble-arrow', direction, () => {
        if (actions.tip(direction)) {
          arrow.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.92)' }, { transform: 'scale(1)' }], { duration: 80 })
        }
      })
      arrow.dataset.direction = direction
      return [direction, arrow] as const
    }),
  )

  // Decorative: it teaches by showing, so it has no text and stays out of the accessibility tree.
  const hand = document.createElement('div')
  hand.className = 'marble-hand'
  hand.hidden = true
  hand.append(icon('pointer'))
  element.append(status, goal, buttons, ...arrows.values(), hand)

  let current: HudStatus | undefined
  const applyTexts = () => {
    undo.setAttribute('aria-label', text('undo'))
    restart.setAttribute('aria-label', text('restart'))
    for (const [direction, arrow] of arrows) arrow.setAttribute('aria-label', text(arrowLabels[direction]))
    if (!current) return
    level.textContent = text('levelProgress', { level: current.level, count: current.levelCount })
    stars.setAttribute('aria-label', text('stars', { stars: current.stars }))
    starIcons.forEach((star, index) => star.classList.toggle('earned', index < current!.stars))
    moves.textContent = text('gameMoves', { moves: current.moves, limit: current.threeStars })
    const sunk = current.goal.filter((marble) => marble.sunk).length
    goal.setAttribute('aria-label', text('goalProgress', { sunk, total: current.goal.length }))
  }

  const showGoal = (marbles: readonly GoalMarble[]) => {
    // The status beside it on portrait screens keeps clear of exactly this much.
    element.style.setProperty('--goal-count', String(marbles.length))
    goal.replaceChildren(
      ...marbles.map(({ color, sunk }) => {
        const chip = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        chip.setAttribute('viewBox', '0 0 24 24')
        chip.setAttribute('aria-hidden', 'true')
        chip.classList.add('marble-chip')
        chip.dataset.color = color
        chip.dataset.sunk = String(sunk)
        const mark = marbleMarks[color].hole
        const light = marbleMarks[color].light
        // Fixed markup from the palette only, never player data.
        chip.innerHTML = sunk
          ? `<circle cx="12" cy="12" r="10.5" fill="${palette[color]}"/><path d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
          : `<circle cx="12" cy="12" r="10.5" fill="${palette[color]}"/>` +
            (mark === 'bar' ? `<rect x="2.5" y="10" width="19" height="4" fill="${light}"/>` : '') +
            (mark === 'dot' ? `<circle cx="7.5" cy="12" r="2.4" fill="${light}"/><circle cx="16.5" cy="12" r="2.4" fill="${light}"/>` : '') +
            `<circle cx="12" cy="12" r="10.5" fill="none" stroke="#ffffff" stroke-width="1.5"/><ellipse cx="8.5" cy="7.5" rx="3" ry="2" fill="#ffffff" opacity="0.55"/>`
        return chip
      }),
    )
  }
  applyTexts()

  return {
    element,
    show(next) {
      current = next
      undo.disabled = !next.canUndo
      showGoal(next.goal)
      applyTexts()
    },
    place(layout) {
      element.dataset.orientation = layout.orientation
      // Outside the circumscribed circle, not the outline, so the arrows never jump when the outline changes (§4).
      const reach = layout.radius + arrowGap + arrowSize / 2
      for (const [direction, arrow] of arrows) {
        const [x, y] = offsets[direction]
        arrow.style.left = `${layout.centreX + x * reach - arrowSize / 2}px`
        arrow.style.top = `${layout.centreY + y * reach - arrowSize / 2}px`
      }
      hand.style.left = `${layout.centreX}px`
      hand.style.top = `${layout.centreY}px`
      hand.style.setProperty('--reach', `${layout.radius * 0.6}px`)
    },
    showHint(direction, pulseArrow) {
      hand.dataset.direction = direction
      hand.hidden = false
      for (const [other, arrow] of arrows) arrow.classList.toggle('is-hinted', pulseArrow && other === direction)
    },
    hideHint() {
      hand.hidden = true
      for (const arrow of arrows.values()) arrow.classList.remove('is-hinted')
    },
    applyTexts,
  }
}
