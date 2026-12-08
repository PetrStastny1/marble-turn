//
// Animations of Marble Turn (BRIEF §8): a tip with its feel (the turn, the settle, rolling, the bounce at a groove end,
// the sway at a marble, the collision, sinking and falling), its Undo, the start of a level, the win, the light of a
// filled hole and the flash of the traps. A motion is a function of elapsed time, so pause and resume only stop
// feeding it time. Moments the game answers with sound and vibration are its cues; the motion itself plays nothing.

import { Quaternion, Vector3 } from 'three'
import { cellCentre, gravityOf, readCell } from '../logic/geometry.ts'
import type { CellId, Vec } from '../logic/geometry.ts'
import type { Color, MarbleRoll, State, Tip } from '../logic/rules.ts'
import { marbleLift, pointOn, quaternionOf } from './scene.ts'
import type { MarbleScene } from './scene.ts'

export const undoMs = 160
export const introMs = 300
const longestRollMs = 600
const settleMs = 80
const bounceMs = 60
const bounceCells = 0.08
const swayMs = 60
const swayCells = 0.05
const collisionBackMs = 120
export const sinkMs = 260
export const holeLightMs = 400
export const fallMs = 500
const winSpinMs = 700
export const winMs = 900
/**
 * The shell opens the result window 600 ms after `reportOutcome` (docs/specs/shell/spec.md), so the report goes out
 * 300 ms into the win: the window appears at 900 ms, as BRIEF §8 asks.
 */
export const winReportMs = 300
export const trapFlashMs = 300
const trapFlashes = 2

/** The durations of BRIEF §8 and their shorter variant for `prefersReducedMotion()`. */
export interface Pace {
  turnMs: number
  msPerCell: number
  /** The settle of the body after a turn. */
  settle: boolean
  /** The spin of the body and the confetti of a win. */
  celebrate: boolean
}

export function paceFor(reducedMotion: boolean): Pace {
  return reducedMotion
    ? { turnMs: 120, msPerCell: 40, settle: false, celebrate: false }
    : { turnMs: 240, msPerCell: 70, settle: true, celebrate: true }
}

/** A moment of a motion the game answers with sound, vibration or another step. */
export type Cue =
  | { kind: 'blocked' }
  | { kind: 'collision' }
  | { kind: 'sink'; color: Color }
  | { kind: 'fall' }
  | { kind: 'report' }
  | { kind: 'trapFlash' }

export interface Motion {
  readonly duration: number
  /** Shows the moment `elapsed` ms after the start; past `duration` it shows the end. */
  show(elapsed: number): void
  /** In order of `at`, each between 0 and `duration`. */
  readonly cues: readonly { at: number; cue: Cue }[]
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
const easeInCubic = (t: number) => t ** 3
const easeOutQuad = (t: number) => 1 - (1 - t) ** 2
const backOvershoot = 1.70158
const easeInBack = (t: number) => (backOvershoot + 1) * t ** 3 - backOvershoot * t ** 2
const easeOutBack = (t: number) => 1 + (backOvershoot + 1) * (t - 1) ** 3 + backOvershoot * (t - 1) ** 2
/** 0 → 1 → 0 over `t` 0–1. */
const bump = (t: number) => (t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0)
const share = (elapsed: number, start: number, length: number) => Math.min(Math.max((elapsed - start) / length, 0), 1)

function vector([x, y, z]: Vec): Vector3 {
  return new Vector3(x, y, z)
}

/**
 * The marble's centre `progress` cells along `path` (0 = the first cell). On one face it moves straight; over an edge
 * it follows a quarter circle of radius 0.5 cell about the line half a cell below the first cell, lifted by the
 * marble's height along the turning normal.
 */
export function pathPoint(path: readonly CellId[], progress: number): Vector3 {
  const last = path.length - 1
  const step = Math.min(Math.max(Math.floor(progress), 0), Math.max(last - 1, 0))
  const fraction = Math.min(Math.max(progress - step, 0), 1)
  if (last === 0) return pointOn(path[0], marbleLift)
  const from = readCell(path[step])
  const to = readCell(path[step + 1])
  if (from.normal.join() === to.normal.join()) {
    return pointOn(from.id, marbleLift).lerp(pointOn(to.id, marbleLift), fraction)
  }
  const n = vector(from.normal)
  const d = vector(to.normal)
  const angle = (fraction * Math.PI) / 2
  const turning = n.clone().multiplyScalar(Math.cos(angle)).addScaledVector(d, Math.sin(angle))
  return vector(cellCentre(from.id))
    .addScaledVector(n, -0.5)
    .addScaledVector(turning, 0.5 + marbleLift)
}

/** The direction a marble moves in at the end of `progress` cells along `path`. */
function heading(path: readonly CellId[], progress: number): Vector3 {
  return pathPoint(path, progress).sub(pathPoint(path, progress - 0.01)).normalize()
}

/**
 * How one marble moves in a tip after the turn: it rolls `distance` cells along `path` (70 ms per cell, the whole
 * roll at most 600 ms, the first cell accelerating with `easeInQuad` over two cell times, which ends at the steady
 * speed, the rest linear) and arrives at `arrival` ms.
 */
function rollTiming(cells: number, distance: number, pace: Pace) {
  const cellMs = Math.min(pace.msPerCell, longestRollMs / (cells + 1))
  const progressAt = (time: number) => {
    if (distance === 0) return 0
    const t = Math.max(0, time)
    const progress = t < 2 * cellMs ? (t / (2 * cellMs)) ** 2 : 1 + (t - 2 * cellMs) / cellMs
    return Math.min(progress, distance)
  }
  // The inverse of `progressAt` at `distance`.
  const arrival = distance === 0 ? 0 : distance < 1 ? 2 * cellMs * Math.sqrt(distance) : (distance + 1) * cellMs
  return { progressAt, arrival }
}

/** Where every marble is at a moment of the tip, and how its end looks. */
interface RollPlan {
  roll: MarbleRoll
  /** ms after the turn when the marble reaches the end of its roll. */
  arrival: number
  /** ms after the turn when the marble is done. */
  end: number
  place(time: number): { position: Vector3 | undefined; scale?: number; spin?: number }
  /** Extra offset a marble that this one ran into gets at `time` (the sway). */
  push?: { color: Color; at(time: number): Vector3 }
}

function planRoll(roll: MarbleRoll, pace: Pace): RollPlan {
  const cells = roll.path.length - 1
  const last = roll.path[cells]
  if (roll.end === 'collided') {
    // Both marbles run half way to the corner cell, then bounce back onto their last cell (§8, collision).
    const path = [...roll.path, roll.collidedAt!]
    const { progressAt, arrival } = rollTiming(cells, cells + 0.5, pace)
    return {
      roll,
      arrival,
      end: arrival + collisionBackMs,
      place: (time) => {
        const back = easeOutQuad(share(time, arrival, collisionBackMs))
        return { position: pathPoint(path, time < arrival ? progressAt(time) : cells + 0.5 * (1 - back)) }
      },
    }
  }
  const { progressAt, arrival } = rollTiming(cells, cells, pace)
  const rolling = (time: number) => pathPoint(roll.path, progressAt(time))
  const moved = cells > 0
  if (roll.end === 'sunk') {
    return {
      roll,
      arrival,
      end: arrival + sinkMs,
      place: (time) => {
        if (time < arrival) return { position: rolling(time) }
        const sink = easeInBack(share(time, arrival, sinkMs))
        return { position: pointOn(last, marbleLift * (1 - sink)), scale: 1 - Math.min(sink, 1) }
      },
    }
  }
  if (roll.end === 'fell') {
    return {
      roll,
      arrival,
      end: arrival + fallMs,
      place: (time) => {
        if (time < arrival) return { position: rolling(time) }
        const fall = easeInCubic(share(time, arrival, fallMs))
        return { position: pointOn(last, marbleLift * (1 - fall)), scale: 1 - fall, spin: fall * 4 * Math.PI }
      },
    }
  }
  if (roll.end === 'grooveEnd' && moved) {
    const back = heading(roll.path, cells).multiplyScalar(-bounceCells)
    return {
      roll,
      arrival,
      end: arrival + bounceMs,
      place: (time) => ({ position: rolling(time).addScaledVector(back, bump(share(time, arrival, bounceMs))) }),
    }
  }
  if (roll.end === 'blockedByMarble' && moved) {
    const forward = heading(roll.path, cells).multiplyScalar(swayCells)
    const sway = (time: number) => bump((time - arrival) / swayMs)
    return {
      roll,
      arrival,
      end: arrival + swayMs,
      place: (time) => ({ position: rolling(time).addScaledVector(forward, -sway(time)) }),
      push: { color: roll.blockedBy!, at: (time) => forward.clone().multiplyScalar(sway(time)) },
    }
  }
  return { roll, arrival, end: arrival, place: (time) => ({ position: rolling(time) }) }
}

/**
 * The body turns from `before` by the tip's turn and settles, then every marble rolls its path at once and ends it:
 * a bounce at a groove end, a sway at a marble, a collision, sinking into its hole or falling into a trap.
 */
export function tipMotion(scene: MarbleScene, before: State, tip: Tip, pace: Pace): Motion {
  const from = quaternionOf(before.rotation)
  const to = quaternionOf(tip.state.rotation)
  const fromFloor = gravityOf(before.rotation)
  const turning = new Quaternion()
  const plans = tip.rolls.map((roll) => planRoll(roll, pace))
  const fell = plans.find(({ roll }) => roll.end === 'fell')
  const cues: { at: number; cue: Cue }[] = []
  const collisions = new Set<CellId>()
  for (const { roll, arrival } of plans) {
    const at = pace.turnMs + arrival
    if (roll.end === 'sunk') cues.push({ at, cue: { kind: 'sink', color: roll.color } })
    if (roll.end === 'fell') cues.push({ at, cue: { kind: 'fall' } })
    if (roll.end === 'blockedByMarble' && roll.path.length > 1) cues.push({ at, cue: { kind: 'blocked' } })
    // Two marbles meet in one collision: one cue for both.
    if (roll.end === 'collided' && !collisions.has(roll.collidedAt!)) {
      collisions.add(roll.collidedAt!)
      cues.push({ at, cue: { kind: 'collision' } })
    }
  }
  cues.sort((a, b) => a.at - b.at)
  return {
    duration: pace.turnMs + Math.max(pace.settle ? settleMs : 0, ...plans.map(({ end }) => end)),
    cues,
    show(elapsed) {
      const turn = easeInOutCubic(Math.min(elapsed / pace.turnMs, 1))
      scene.setRotation(turning.slerpQuaternions(from, to, turn))
      scene.setFloor(fromFloor, tip.gravity, turn)
      if (elapsed >= pace.turnMs) scene.setCeiling(tip.gravity)
      if (pace.settle) scene.setBodyScale(1 - 0.02 * bump(share(elapsed, pace.turnMs, settleMs)))
      const time = elapsed - pace.turnMs
      const pushes = plans.flatMap(({ push }) => (push ? [push] : []))
      for (const plan of plans) {
        const { position, scale, spin } = plan.place(time)
        for (const push of pushes) if (push.color === plan.roll.color) position?.add(push.at(time))
        scene.placeMarble(plan.roll.color, scale === undefined || scale > 0 ? position : undefined, { scale, spin })
        if (plan.roll.end === 'sunk') scene.setHoleFilled(plan.roll.color, time >= plan.arrival)
      }
      if (fell) {
        const fall = share(time, fell.arrival, fallMs)
        scene.setTrapGlow(bump(fall * 2) + (fall > 0.5 ? bump(fall * 2 - 1) : 0), fell.roll.path[fell.roll.path.length - 1])
        scene.setDim(fall)
      }
    },
  }
}

/** Undo plays the tip backwards in 160 ms: the body turns back while the marbles return along their paths. */
export function undoMotion(scene: MarbleScene, after: State, tip: Tip, before: State): Motion {
  const from = quaternionOf(after.rotation)
  const to = quaternionOf(before.rotation)
  const turning = new Quaternion()
  return {
    duration: undoMs,
    cues: [],
    show(elapsed) {
      const progress = easeInOutCubic(Math.min(elapsed / undoMs, 1))
      scene.setRotation(turning.slerpQuaternions(from, to, progress))
      scene.setFloor(tip.gravity, gravityOf(before.rotation), progress)
      if (progress === 1) scene.setCeiling(gravityOf(before.rotation))
      for (const roll of tip.rolls) {
        const cells = roll.path.length - 1
        scene.placeMarble(roll.color, pathPoint(roll.path, cells * (1 - progress)))
        if (roll.end === 'sunk') scene.setHoleFilled(roll.color, false)
      }
    },
  }
}

/** The start of a level: the body appears, scale 0.9 → 1 and opacity 0 → 1 in 300 ms `easeOutCubic`. */
export function introMotion(scene: MarbleScene): Motion {
  return {
    duration: introMs,
    cues: [],
    show(elapsed) {
      const appear = easeOutCubic(Math.min(elapsed / introMs, 1))
      scene.setBodyScale(0.9 + 0.1 * appear)
      scene.setOpacity(appear)
    },
  }
}

/**
 * The win after the last marble sank: one turn of the body about the vertical axis (700 ms `easeOutBack`) and confetti
 * (900 ms); the report goes out so that the result window opens at 900 ms. Reduced motion keeps only the pause.
 */
export function winMotion(scene: MarbleScene, state: State, pace: Pace): Motion {
  const rest = quaternionOf(state.rotation)
  const up = new Vector3(0, 1, 0)
  const spin = new Quaternion()
  return {
    duration: pace.celebrate ? winMs : winReportMs,
    cues: [{ at: winReportMs, cue: { kind: 'report' } }],
    show(elapsed) {
      if (!pace.celebrate) return
      spin.setFromAxisAngle(up, 2 * Math.PI * easeOutBack(Math.min(elapsed / winSpinMs, 1)))
      scene.setRotation(spin.multiply(rest))
      scene.setConfetti(elapsed < winMs ? elapsed / winMs : 1)
    },
  }
}

/** The ring of light that spreads from a hole when its marble sank. */
export function holeLightMotion(scene: MarbleScene, color: Color): Motion {
  return {
    duration: holeLightMs,
    cues: [],
    show(elapsed) {
      scene.setHoleLight(color, elapsed < holeLightMs ? elapsed / holeLightMs : 1)
    },
  }
}

/** Level 3 introduces traps (BRIEF §6): they flash twice with their violet rim, 300 ms each. */
export function trapFlashMotion(scene: MarbleScene): Motion {
  const duration = trapFlashes * trapFlashMs
  return {
    duration,
    cues: Array.from({ length: trapFlashes }, (_, index) => ({ at: index * trapFlashMs, cue: { kind: 'trapFlash' } as const })),
    show(elapsed) {
      scene.setTrapGlow(elapsed < duration ? bump((elapsed % trapFlashMs) / trapFlashMs) : 0)
    },
  }
}

/** Shows `state` at once and clears every effect: the start of a level, Restart. */
export function showState(scene: MarbleScene, state: State, colors: readonly Color[]): void {
  scene.setRotation(quaternionOf(state.rotation))
  const floor = gravityOf(state.rotation)
  scene.setFloor(floor, floor, 1)
  scene.setCeiling(floor)
  scene.setBodyScale(1)
  scene.setOpacity(1)
  scene.setDim(0)
  scene.setConfetti(1)
  scene.setTrapGlow(0)
  for (const color of colors) {
    const cell = state.marbles[color]
    scene.placeMarble(color, cell === undefined ? undefined : pointOn(cell, marbleLift), { jump: true })
    scene.setHoleFilled(color, cell === undefined)
    scene.setHoleLight(color, 1)
  }
}
