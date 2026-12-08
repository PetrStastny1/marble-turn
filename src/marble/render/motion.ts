// Animations of one tip and of its Undo (BRIEF §8, base version): the body turns about its centre, then the marbles
// roll along the paths the rules computed. A motion is a function of elapsed time, so pause and resume only stop
// feeding it time.
//
// WP3 adds the feel on top of these timelines: settling of the body, bounce at a groove end, sway at a marble,
// collision, sinking and falling, the win spin, confetti and reduced motion. Each has its place marked below.

import { Quaternion, Vector3 } from 'three'
import { cellCentre, gravityOf, readCell } from '../logic/geometry.ts'
import type { CellId, Vec } from '../logic/geometry.ts'
import type { Color, MarbleRoll, State, Tip } from '../logic/rules.ts'
import { marbleLift, pointOn, quaternionOf } from './scene.ts'
import type { MarbleScene } from './scene.ts'

export const tipMs = 240
export const undoMs = 160
const msPerCell = 70
const longestRollMs = 600

export interface Motion {
  readonly duration: number
  /** Shows the moment `elapsed` ms after the start; past `duration` it shows the end. */
  show(elapsed: number): void
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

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

/**
 * Cells rolled after `elapsed` ms of a roll over `cells` cells: 70 ms per cell, the whole roll at most 600 ms, so long
 * rolls go faster. The first cell accelerates (`easeInQuad` over two cell times, which ends at the steady speed),
 * the rest is linear.
 */
function rolled(cells: number, elapsed: number): number {
  if (cells === 0) return 0
  const cellMs = Math.min(msPerCell, longestRollMs / (cells + 1))
  const time = Math.max(0, elapsed)
  const progress = time < 2 * cellMs ? (time / (2 * cellMs)) ** 2 : 1 + (time - 2 * cellMs) / cellMs
  return Math.min(progress, cells)
}

function rollMs(roll: MarbleRoll): number {
  const cells = roll.path.length - 1
  return cells === 0 ? 0 : (cells + 1) * Math.min(msPerCell, longestRollMs / (cells + 1))
}

/** Marbles that left the body show only until they reach their hole or trap. */
const leaves = (roll: MarbleRoll) => roll.end === 'sunk' || roll.end === 'fell'

/** The body turns from `before` by the tip's turn, then every marble rolls its path at once. */
export function tipMotion(scene: MarbleScene, before: State, tip: Tip): Motion {
  const from = quaternionOf(before.rotation)
  const to = quaternionOf(tip.state.rotation)
  const fromFloor = gravityOf(before.rotation)
  const rolling = Math.max(0, ...tip.rolls.map(rollMs))
  const turning = new Quaternion()
  return {
    duration: tipMs + rolling,
    show(elapsed) {
      // WP3: the 80 ms settle of the body (scale 1 → 0.98 → 1) follows the turn here.
      const turn = easeInOutCubic(Math.min(elapsed / tipMs, 1))
      scene.setRotation(turning.slerpQuaternions(from, to, turn))
      scene.setFloor(fromFloor, tip.gravity, turn)
      if (elapsed >= tipMs) scene.setCeiling(tip.gravity)
      for (const roll of tip.rolls) {
        const cells = roll.path.length - 1
        const progress = rolled(cells, elapsed - tipMs)
        // WP3: bounce at a groove end, sway at a marble, the collision bounce, sinking (260 ms) and falling (500 ms).
        const gone = leaves(roll) && progress >= cells
        scene.placeMarble(roll.color, gone ? undefined : pathPoint(roll.path, progress))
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
    show(elapsed) {
      const progress = easeInOutCubic(Math.min(elapsed / undoMs, 1))
      scene.setRotation(turning.slerpQuaternions(from, to, progress))
      scene.setFloor(tip.gravity, gravityOf(before.rotation), progress)
      if (progress === 1) scene.setCeiling(gravityOf(before.rotation))
      for (const roll of tip.rolls) {
        const cells = roll.path.length - 1
        scene.placeMarble(roll.color, pathPoint(roll.path, cells * (1 - progress)))
      }
    },
  }
}

/** Shows `state` at once: the start of a level, Restart. */
export function showState(scene: MarbleScene, state: State, colors: readonly Color[]): void {
  scene.setRotation(quaternionOf(state.rotation))
  const floor = gravityOf(state.rotation)
  scene.setFloor(floor, floor, 1)
  scene.setCeiling(floor)
  for (const color of colors) {
    const cell = state.marbles[color]
    scene.placeMarble(color, cell === undefined ? undefined : pointOn(cell, marbleLift), true)
  }
}
