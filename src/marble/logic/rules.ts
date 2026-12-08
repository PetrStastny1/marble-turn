// Rules of Marble Turn on a cube (BRIEF §3.1–3.6), shared by the game and the level tools. Pure: no Three.js, DOM,
// clock, randomness or storage.
//
// The player tips the glass body by 90°. Every marble then rolls along the grooves in the direction of gravity until
// it stands on a horizontal cell, reaches the end of its groove, meets another marble, sinks into its own hole or
// falls into a trap.

import type { Puzzle } from '../../../tools/levels/contract.ts'
import {
  directions,
  dot,
  gravityOf,
  grooveCells,
  grooveId,
  identity,
  isHorizontal,
  multiply,
  neighbour,
  readCell,
  turns,
} from './geometry.ts'
import type { Cell, CellId, Direction, GrooveId, Matrix, Vec } from './geometry.ts'

export type Color = 'red' | 'blue' | 'yellow'

/** Every colour in the order used by state keys and level files. */
export const colors: readonly Color[] = ['red', 'blue', 'yellow']

/** A level as stored in `levels.json` (BRIEF §5.1). */
export interface Level {
  /** Phase P plays only `cube`: one voxel spanning `[0, size]³`. */
  body: { kind: 'cube'; size: number } | { kind: 'polycube'; cellsPerEdge: number; voxels: [number, number, number][] }
  /** Sorted. */
  grooves: GrooveId[]
  /** Start cell of each marble, at most one per colour. */
  marbles: Partial<Record<Color, CellId>>
  /** Exactly the colours of `marbles`. */
  holes: Partial<Record<Color, CellId>>
  traps: CellId[]
  /** Phase F. A level that uses any of the following is refused in phase P. */
  oneWay?: { from: CellId; to: CellId }[]
  brakes?: CellId[]
  switches?: { cell: CellId; gates: GrooveId[] }[]
  closedGates?: GrooveId[]
}

/** The position of a play: the body's rotation and the marbles still on it. */
export interface State {
  /** `R`: turns body coordinates into world coordinates. The start is the identity. */
  rotation: Matrix
  /** Cell of every marble still on the body; a marble that sank or fell is missing. */
  marbles: Partial<Record<Color, CellId>>
  /** A marble fell into a trap. A lost state is final. */
  lost: boolean
}

/** A level read once for fast rule evaluation. */
export interface Board {
  size: number
  grooves: ReadonlySet<GrooveId>
  traps: ReadonlySet<CellId>
  /** Hole cell → the colour that sinks there. */
  holes: ReadonlyMap<CellId, Color>
  /** Colours of the level's marbles, in `colors` order. */
  colors: readonly Color[]
  start: State
}

/**
 * How a marble's roll ended in one tip:
 * - `resting`: it stood on a horizontal cell (floor or ceiling) and did not move;
 * - `landed`: it rolled over an edge onto the floor and stopped there;
 * - `grooveEnd`: no groove leads on in the direction of gravity (it may not have moved at all);
 * - `blockedByMarble`: the next cell holds another marble (`blockedBy`);
 * - `collided`: it met a marble of the same height on the same cell, so both stay one cell before it (`collidedAt`);
 * - `sunk`: it reached the hole of its colour and left the body;
 * - `fell`: it reached a trap and left the body; the tip is lost.
 */
export type MarbleEnd = 'resting' | 'landed' | 'grooveEnd' | 'blockedByMarble' | 'collided' | 'sunk' | 'fell'

/** One marble's movement in a tip, everything the renderer needs to animate it. */
export interface MarbleRoll {
  color: Color
  /**
   * Index of the marble's height group: marbles of group 0 (the lowest) move first and are obstacles for later
   * groups; marbles of one group move together.
   */
  group: number
  /**
   * Cells the marble occupied in order: the start cell first, the cell where it ends last (the hole or trap for
   * `sunk` and `fell`, the cell before `collidedAt` for `collided`). A marble that did not move has one cell.
   */
  path: readonly CellId[]
  end: MarbleEnd
  /** For `blockedByMarble`: the marble on the next cell. */
  blockedBy?: Color
  /** For `collided`: the cell the colliding marbles headed for and did not enter. */
  collidedAt?: CellId
}

export type Outcome = 'playing' | 'won' | 'lost'

/** The result of one tip. */
export interface Tip {
  direction: Direction
  /** `T`, the world rotation of this tip; the body turns from `R` to `T · R` (`state.rotation`). */
  turn: Matrix
  /** Gravity in body coordinates after the tip; the floor is the face with this normal. */
  gravity: Vec
  /** Every marble that was on the body before the tip, in the order of evaluation. */
  rolls: readonly MarbleRoll[]
  state: State
  outcome: Outcome
}

/** The marbles (or holes) that are there, in `colors` order. */
function placed(cells: Partial<Record<Color, CellId>>): { color: Color; cell: Cell }[] {
  return colors.flatMap((color) => {
    const id = cells[color]
    return id === undefined ? [] : [{ color, cell: readCell(id) }]
  })
}

/** Reads and checks a level. Refuses levels phase P cannot play rather than ignoring their elements. */
export function readLevel(level: Level): Board {
  if (level.body.kind !== 'cube') throw new Error('Only the cube is playable in phase P')
  if (level.oneWay || level.brakes || level.switches || level.closedGates) {
    throw new Error('One-way grooves, brakes and switches are not playable in phase P')
  }
  const present = placed(level.marbles)
  const holes = placed(level.holes)
  if (present.length === 0 || present.map(({ color }) => color).join() !== holes.map(({ color }) => color).join()) {
    throw new Error('A level needs a marble and exactly one hole for each marble colour')
  }
  for (const groove of level.grooves) for (const cell of grooveCells(groove)) readCell(cell)
  for (const trap of level.traps) readCell(trap)
  return {
    size: level.body.size,
    grooves: new Set(level.grooves),
    traps: new Set(level.traps),
    holes: new Map(holes.map(({ color, cell }) => [cell.id, color])),
    colors: present.map(({ color }) => color),
    start: { rotation: identity, marbles: level.marbles, lost: false },
  }
}

/** Rolls one marble until it stops (BRIEF §3.4 step 4 a–g); `occupied` maps cells to the marbles that block them. */
function roll(board: Board, color: Color, start: Cell, gravity: Vec, occupied: ReadonlyMap<CellId, Color>) {
  const path = [start.id]
  if (isHorizontal(start, gravity)) return { path, end: 'resting' as const }
  for (let cell = start; ; ) {
    const next = neighbour(cell, gravity, board.size)
    if (!board.grooves.has(grooveId(cell.id, next.id))) return { path, end: 'grooveEnd' as const }
    const blocker = occupied.get(next.id)
    if (blocker) return { path, end: 'blockedByMarble' as const, blockedBy: blocker }
    path.push(next.id)
    if (board.traps.has(next.id)) return { path, end: 'fell' as const }
    if (board.holes.get(next.id) === color) return { path, end: 'sunk' as const }
    if (isHorizontal(next, gravity)) return { path, end: 'landed' as const }
    cell = next
  }
}

/** Lets every marble roll under the gravity of `rotation` (BRIEF §3.4 steps 3–6). */
function settle(board: Board, state: State, rotation: Matrix): Omit<Tip, 'direction' | 'turn'> {
  const gravity = gravityOf(rotation)
  // A larger `c · g` is lower; the sort is stable, so equal heights keep the colour order.
  const marbles = placed(state.marbles)
    .map(({ color, cell }) => ({ color, cell, height: dot(cell.doubled, gravity) }))
    .sort((a, b) => b.height - a.height)
  const occupied = new Map(marbles.map(({ color, cell }) => [cell.id, color]))
  const rolls: MarbleRoll[] = []
  const after: Partial<Record<Color, CellId>> = {}
  let lost = false

  for (let first = 0, group = 0; first < marbles.length; group++) {
    let last = first
    while (last < marbles.length && marbles[last].height === marbles[first].height) last++
    const members = marbles.slice(first, last)
    first = last

    // Marbles of one group never stand in each other's way, they only meet at the end (collision).
    for (const { cell } of members) occupied.delete(cell.id)
    const groupRolls = members.map(({ color, cell }): MarbleRoll => ({ color, group, ...roll(board, color, cell, gravity, occupied) }))
    const ends = groupRolls.map(({ path }) => path[path.length - 1])
    for (const [index, groupRoll] of groupRolls.entries()) {
      const end = ends[index]
      const collided = ends.filter((other) => other === end).length > 1
      const settled = collided
        ? { ...groupRoll, path: groupRoll.path.slice(0, -1), end: 'collided' as const, collidedAt: end }
        : groupRoll
      rolls.push(settled)
      if (settled.end === 'fell') lost = true
      else if (settled.end !== 'sunk') {
        const cell = settled.path[settled.path.length - 1]
        occupied.set(cell, settled.color)
        after[settled.color] = cell
      }
    }
  }

  const next = { rotation, marbles: after, lost }
  return { gravity, rolls, state: next, outcome: outcomeOf(next) }
}

/** One tip of the body in `direction` (BRIEF §3.4). A tip that moves no marble still turns the body. */
export function tip(board: Board, state: State, direction: Direction): Tip {
  const turn = turns[direction]
  return { direction, turn, ...settle(board, state, multiply(turn, state.rotation)) }
}

export function outcomeOf(state: State): Outcome {
  if (state.lost) return 'lost'
  return Object.keys(state.marbles).length === 0 ? 'won' : 'playing'
}

/**
 * Whether the level starts at rest (BRIEF §3.6): under the starting gravity `(0, −1, 0)` no marble would move. The
 * generator and the level checks require it.
 */
export function startsAtRest(board: Board): boolean {
  return settle(board, board.start, identity).rolls.every(({ path, end }) => path.length === 1 && end !== 'collided')
}

/**
 * The level as a state graph for the level tools. The key is gravity plus the marble cells: turning the body about
 * the vertical axis does not change how the marbles behave, so those states are one (BRIEF §5.1). Every lost state
 * has the key `"lost"`, and a finished state offers no moves.
 */
export function puzzle(level: Level): Puzzle<State, Direction> {
  const board = readLevel(level)
  return {
    start: board.start,
    moves: (state) => (outcomeOf(state) === 'playing' ? directions : []),
    apply: (state, direction) => tip(board, state, direction).state,
    isSolved: (state) => outcomeOf(state) === 'won',
    key: (state) =>
      state.lost
        ? 'lost'
        : `${gravityOf(state.rotation).join(',')}|${board.colors.map((color) => state.marbles[color] ?? '-').join('|')}`,
  }
}
