// Player input of a level (BRIEF §4): a swipe anywhere in the game area and the keyboard. The on-screen arrows and
// buttons are in hud.ts. Whether a command is carried out now, queued or dropped decides the game (../index.ts).

import type { Direction } from '../logic/geometry.ts'

/** A swipe tips the body when it covers at least this many CSS px ... */
export const swipeDistance = 24
/** ... within this many ms of pressing. */
export const swipeMs = 700

export interface Commands {
  tip(direction: Direction): void
  undo(): void
  restart(): void
  /** Whether a level waits for input; otherwise keys stay with the page, e.g. for the template's menus. */
  listening(): boolean
}

const keyCommands: Readonly<Partial<Record<string, Direction | 'undo' | 'restart'>>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyZ: 'undo',
  Backspace: 'undo',
  KeyR: 'restart',
}

/** Listens on `area` for swipes and on the window for keys; returns the function that stops listening. */
export function listen(area: HTMLElement, commands: Commands): () => void {
  let swipe: { pointer: number; x: number; y: number; time: number } | undefined

  const onPointerDown = (event: PointerEvent) => {
    // Buttons over the game (arrows, Undo, Restart) are pressed, not swiped.
    if (!event.isPrimary || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest('button')) return
    swipe = { pointer: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!swipe || event.pointerId !== swipe.pointer) return
    const dx = event.clientX - swipe.x
    const dy = event.clientY - swipe.y
    if (Math.hypot(dx, dy) < swipeDistance) return
    const quick = event.timeStamp - swipe.time <= swipeMs
    // One swipe is one tip at most: once it covered the distance it is used up, quick or not.
    swipe = undefined
    if (!quick) return
    if (Math.abs(dx) > Math.abs(dy)) commands.tip(dx > 0 ? 'right' : 'left')
    else commands.tip(dy > 0 ? 'down' : 'up')
  }

  const onPointerEnd = (event: PointerEvent) => {
    if (!swipe || event.pointerId !== swipe.pointer) return
    // The last position may complete the swipe, e.g. a fast flick that reports few moves.
    if (event.type === 'pointerup') onPointerMove(event)
    swipe = undefined
  }

  const drop = () => {
    swipe = undefined
  }
  const onPointerOut = (event: PointerEvent) => {
    // No related target: the pointer left the window.
    if (event.relatedTarget === null) drop()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const command = keyCommands[event.code]
    if (!command || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
      return
    }
    if (!commands.listening()) return
    event.preventDefault()
    if (event.repeat) return
    if (command === 'undo') commands.undo()
    else if (command === 'restart') commands.restart()
    else commands.tip(command)
  }

  area.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerEnd)
  window.addEventListener('pointercancel', drop)
  window.addEventListener('pointerout', onPointerOut)
  window.addEventListener('blur', drop)
  window.addEventListener('keydown', onKeyDown)
  return () => {
    area.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', drop)
    window.removeEventListener('pointerout', onPointerOut)
    window.removeEventListener('blur', drop)
    window.removeEventListener('keydown', onKeyDown)
  }
}
