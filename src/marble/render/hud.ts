// The HUD over the scene (BRIEF §4, §7, §9.4): level number, moves with the three-star limit, Undo and Restart, the
// four arrows around the body and the hand that teaches the first moves (§6). Plain DOM above the canvas; the text
// comes from src/i18n.

import type { MessageKey, Translate } from '../../i18n/contract.ts'
import { directions } from '../logic/geometry.ts'
import type { Direction } from '../logic/geometry.ts'
import { arrowGap, arrowSize } from './scene.ts'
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

export interface HudStatus {
  level: number
  moves: number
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
  const level = document.createElement('span')
  level.className = 'marble-level'
  const moves = document.createElement('span')
  moves.className = 'marble-moves'
  status.append(level, moves)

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
  element.append(status, buttons, ...arrows.values(), hand)

  let current: HudStatus | undefined
  const applyTexts = () => {
    undo.setAttribute('aria-label', text('undo'))
    restart.setAttribute('aria-label', text('restart'))
    for (const [direction, arrow] of arrows) arrow.setAttribute('aria-label', text(arrowLabels[direction]))
    if (!current) return
    level.textContent = text('level', { level: current.level })
    moves.textContent = text('gameMoves', { moves: current.moves, limit: current.threeStars })
  }
  applyTexts()

  return {
    element,
    show(next) {
      current = next
      undo.disabled = !next.canUndo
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
