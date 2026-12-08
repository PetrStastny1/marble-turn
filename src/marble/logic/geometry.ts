// Cells, grooves and rotations of the body (BRIEF §3.2, §3.3, §5.1). Pure: no Three.js, DOM, clock or randomness.
//
// Positions are kept doubled, as in `CellId`: the centre of a cell has whole coordinates only when multiplied by 2.

/** A vector in body or world coordinates: x to the right, y up, z towards the player in the starting position. */
export type Vec = readonly [number, number, number]

/** A 3 × 3 rotation with entries −1, 0 and 1, stored by rows. */
export type Matrix = readonly [Vec, Vec, Vec]

/**
 * One cell of the body's surface: `"<normal>@<2·cx>,<2·cy>,<2·cz>"`, the normal `+x` … `-z` and the cell's centre in
 * body coordinates times 2, for example `"+y@3,6,3"` for the middle of the top face of a cube of size 3.
 */
export type CellId = string

/** A groove: its two cell ids sorted by UTF-16 code units and joined by `|`, for example `"+y@3,6,3|+y@3,6,5"`. */
export type GrooveId = string

export interface Cell {
  id: CellId
  /** Outward normal in body coordinates, one of ±x, ±y, ±z. */
  normal: Vec
  /** Centre in body coordinates times 2. */
  doubled: Vec
}

/** Where the player tips the body, as a direction on the screen; the marbles roll that way. */
export type Direction = 'left' | 'right' | 'up' | 'down'

export const directions: readonly Direction[] = ['left', 'right', 'up', 'down']

/**
 * `T` of each tip (BRIEF §3.4): the world turns by 90° and the face the player tips towards becomes the floor.
 * The new rotation of the body is `T · R`.
 */
export const turns: Readonly<Record<Direction, Matrix>> = {
  down: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  up: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  right: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]],
  left: [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
}

export const identity: Matrix = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

const axes = ['x', 'y', 'z'] as const
const cellPattern = /^([+-])([xyz])@(\d+),(\d+),(\d+)$/

function vec(component: (axis: number) => number): Vec {
  return [component(0), component(1), component(2)]
}

export function dot(a: Vec, b: Vec): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function multiply(a: Matrix, b: Matrix): Matrix {
  // Starting the sum at +0 keeps zeros positive (`-1 * 0` is −0), so equal rotations compare equal.
  const row = (r: Vec) => vec((column) => 0 + r[0] * b[0][column] + r[1] * b[1][column] + r[2] * b[2][column])
  return [row(a[0]), row(a[1]), row(a[2])]
}

/** `matrix · vector`. */
export function rotate(matrix: Matrix, vector: Vec): Vec {
  return vec((row) => 0 + dot(matrix[row], vector))
}

/** Gravity in body coordinates, `g = Rᵀ · (0, −1, 0)`: the negated second row of `R`. */
export function gravityOf(rotation: Matrix): Vec {
  // `0 - value` rather than `-value`, so a zero stays +0.
  return vec((axis) => 0 - rotation[1][axis])
}

function normalName(normal: Vec): string {
  const axis = normal.findIndex((value) => value !== 0)
  return `${normal[axis] > 0 ? '+' : '-'}${axes[axis]}`
}

export function cellId(normal: Vec, doubled: Vec): CellId {
  return `${normalName(normal)}@${doubled.join(',')}`
}

export function readCell(id: CellId): Cell {
  const match = cellPattern.exec(id)
  if (!match) throw new Error(`Not a cell id: ${id}`)
  const [, sign, axis, x, y, z] = match
  const normal: [number, number, number] = [0, 0, 0]
  normal[axes.indexOf(axis as (typeof axes)[number])] = sign === '+' ? 1 : -1
  return { id, normal, doubled: [Number(x), Number(y), Number(z)] }
}

/** The centre of a cell in body coordinates (not doubled), for drawing. */
export function cellCentre(id: CellId): Vec {
  const [x, y, z] = readCell(id).doubled
  return [x / 2, y / 2, z / 2]
}

export function grooveId(a: CellId, b: CellId): GrooveId {
  return [a, b].sort().join('|')
}

export function grooveCells(id: GrooveId): readonly [CellId, CellId] {
  const [a, b] = id.split('|')
  return [a, b]
}

/** A cell is horizontal (floor or ceiling) when its normal is parallel to gravity. */
export function isHorizontal(cell: Cell, gravity: Vec): boolean {
  return dot(cell.normal, gravity) !== 0
}

/**
 * The next cell one step in `direction` (a unit vector perpendicular to the cell's normal) on a cube of `size` cells
 * per edge (BRIEF §3.3, cases 1 and 4): on the same face, or over the convex edge onto the face that faces
 * `direction`.
 */
export function neighbour(cell: Cell, direction: Vec, size: number): Cell {
  const axis = direction.findIndex((value) => value !== 0)
  const along = cell.doubled[axis] + 2 * direction[axis]
  if (along > 0 && along < 2 * size) {
    const doubled = vec((index) => cell.doubled[index] + 2 * direction[index])
    return { id: cellId(cell.normal, doubled), normal: cell.normal, doubled }
  }
  const doubled = vec((index) => cell.doubled[index] + direction[index] - cell.normal[index])
  return { id: cellId(direction, doubled), normal: direction, doubled }
}
