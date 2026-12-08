// Marble Turn for the generic level tools (`LevelGame`, tools/levels/contract.ts). Phase P: the cube with traps and
// up to three marbles; the phase F elements are refused.

import type { LevelGame, Random } from '../levels/contract.ts'
import { cellId, grooveCells, grooveId, identity, multiply, neighbour, readCell, rotate } from '../../src/marble/logic/geometry.ts'
import type { Cell, CellId, Direction, Matrix, Vec } from '../../src/marble/logic/geometry.ts'
import { colors, puzzle, readLevel } from '../../src/marble/logic/rules.ts'
import type { Color, Level, State } from '../../src/marble/logic/rules.ts'

/** Elements in the order the campaign introduces them (BRIEF §5.1, §5.3). */
export const elementOrder = ['trap', 'marble2', 'oneWay', 'brake', 'prism', 'switch', 'cube4', 'lshape', 'marble3'] as const

function elements(level: Level): string[] {
  const marbles = Object.keys(level.marbles).length
  const used = new Set<string>()
  if (level.traps.length > 0) used.add('trap')
  if (marbles >= 2) used.add('marble2')
  if (marbles >= 3) used.add('marble3')
  return elementOrder.filter((element) => used.has(element))
}

const quarterTurns: readonly Matrix[] = [
  identity,
  [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
]
const mirror: Matrix = [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]

/** The 8 symmetries of the cube that keep the starting gravity: 4 turns about the vertical axis, each also mirrored. */
const symmetries: readonly Matrix[] = quarterTurns.flatMap((turn) => [turn, multiply(turn, mirror)])

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]]
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  )
}

/** Every way to recolour the marbles: `recolourings[n][c]` is the new colour of colour `colors[c]`. */
const recolourings = permutations(colors)

/**
 * The level as a string, the least over the 8 symmetries and all recolourings (BRIEF §5.1): mirrored, turned and
 * recoloured copies of one puzzle get the same fingerprint.
 */
function fingerprint(level: Level): string {
  const { size } = readLevel(level)
  const variants = symmetries.flatMap((symmetry) => {
    const place = (id: CellId): CellId => {
      const { normal, doubled } = readCell(id)
      const centred: Vec = [doubled[0] - size, doubled[1] - size, doubled[2] - size]
      const moved = rotate(symmetry, centred)
      return cellId(rotate(symmetry, normal), [moved[0] + size, moved[1] + size, moved[2] + size])
    }
    const grooves = level.grooves
      .map((groove) => {
        const [a, b] = grooveCells(groove)
        return grooveId(place(a), place(b))
      })
      .sort()
    const traps = level.traps.map(place).sort()
    return recolourings.map((recolouring) => {
      const recolour = (cells: Partial<Record<Color, CellId>>) => {
        const result: Partial<Record<Color, CellId>> = {}
        for (const color of colors) {
          const original = colors[recolouring.indexOf(color)]
          const cell = cells[original]
          if (cell !== undefined) result[color] = place(cell)
        }
        return result
      }
      return JSON.stringify({ body: level.body, grooves, marbles: recolour(level.marbles), holes: recolour(level.holes), traps })
    })
  })
  return variants.sort()[0]
}

/** Every cell of a cube with `size` cells per edge. */
function cubeCells(size: number): Cell[] {
  const cells: Cell[] = []
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [1, -1]) {
      const normal: [number, number, number] = [0, 0, 0]
      normal[axis] = sign
      const [first, second] = [0, 1, 2].filter((other) => other !== axis)
      for (let i = 0; i < size; i++) {
        for (let j = 0; j < size; j++) {
          const doubled: [number, number, number] = [0, 0, 0]
          doubled[axis] = sign > 0 ? 2 * size : 0
          doubled[first] = 2 * i + 1
          doubled[second] = 2 * j + 1
          cells.push(readCell(cellId(normal, doubled)))
        }
      }
    }
  }
  return cells
}

const units: readonly Vec[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
const startingGravity: Vec = [0, -1, 0]

/**
 * A random cube of size 3: each possible groove with probability 0.3, holes and traps on grooved cells, marbles on
 * cells where the starting gravity cannot move them. The generator solves and filters it afterwards.
 */
function candidate(random: Random, wanted: readonly string[]): Level {
  const unsupported = wanted.filter((element) => !['trap', 'marble2', 'marble3'].includes(element))
  if (unsupported.length > 0) throw new Error(`Phase P cannot generate ${unsupported.join(', ')}`)
  const size = 3
  const cells = cubeCells(size)
  const possible = new Set<string>()
  for (const cell of cells) {
    for (const direction of units) {
      if (direction.some((value, axis) => value !== 0 && cell.normal[axis] !== 0)) continue
      possible.add(grooveId(cell.id, neighbour(cell, direction, size).id))
    }
  }
  const grooves = [...possible].filter(() => random() < 0.3).sort()
  const chosen = new Set(grooves)
  const grooved = new Set(grooves.flatMap((groove) => grooveCells(groove)))
  const taken = new Set<CellId>()
  const pick = (pool: readonly CellId[]): CellId => {
    const free = pool.filter((id) => !taken.has(id))
    const id = free[Math.floor(random() * free.length)]
    taken.add(id)
    return id
  }

  const marbleCount = wanted.includes('marble3') ? 3 : wanted.includes('marble2') ? 2 : 1
  const used = colors.slice(0, marbleCount)
  const holeCells = cells.map(({ id }) => id).filter((id) => grooved.has(id))
  // Too few grooves for holes and traps is no level anyway; any cell keeps the candidate well formed.
  const holePool = holeCells.length >= marbleCount + 3 ? holeCells : cells.map(({ id }) => id)
  const holes: Partial<Record<Color, CellId>> = {}
  for (const color of used) holes[color] = pick(holePool)
  const traps = wanted.includes('trap') ? Array.from({ length: 1 + Math.floor(random() * 3) }, () => pick(holePool)).sort() : []
  const atRest = cells
    .filter((cell) => cell.normal[1] !== 0 || !chosen.has(grooveId(cell.id, neighbour(cell, startingGravity, size).id)))
    .map(({ id }) => id)
  const marbles: Partial<Record<Color, CellId>> = {}
  for (const color of used) marbles[color] = pick(atRest)
  return { body: { kind: 'cube', size }, grooves, marbles, holes, traps }
}

export const marbleLevelGame: LevelGame<Level, State, Direction> = {
  puzzle,
  elements,
  fingerprint,
  candidate,
}
