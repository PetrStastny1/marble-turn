import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gravityOf, identity, multiply, turns } from './geometry.ts'
import type { Direction, Vec } from './geometry.ts'
import { play, startAttempt } from './attempt.ts'
import { outcomeOf, readLevel, startsAtRest, tip } from './rules.ts'
import type { Color, Level, MarbleRoll, Tip } from './rules.ts'

/**
 * A cell of the cube of size 3 in the notation of docs/game/PROTOTYPE.md: `<face>:<i>,<j>`, where `i` and `j` are the
 * cell indices along the two other axes in x, y, z order. `at('+y:1,1')` is the middle of the top face.
 */
function at(notation: string): string {
  const [, sign, axis, i, j] = /^([+-])([xyz]):(\d),(\d)$/.exec(notation) ?? []
  const normalAxis = 'xyz'.indexOf(axis)
  const others = [0, 1, 2].filter((other) => other !== normalAxis)
  const doubled = [0, 0, 0]
  doubled[normalAxis] = sign === '+' ? 6 : 0
  doubled[others[0]] = 2 * Number(i) + 1
  doubled[others[1]] = 2 * Number(j) + 1
  return `${sign}${axis}@${doubled.join(',')}`
}

/** Grooves along a chain of cells, each joining one cell to the next. */
function chain(...cells: string[]): string[] {
  return cells.slice(1).map((cell, index) => [cells[index], cell].sort().join('|'))
}

function cube(parts: Partial<Level>): Level {
  return { body: { kind: 'cube', size: 3 }, grooves: [], marbles: {}, holes: {}, traps: [], ...parts }
}

function tipFromStart(level: Level, direction: Direction): Tip {
  const board = readLevel(level)
  return tip(board, board.start, direction)
}

function rollOf(result: Tip, color: Color): MarbleRoll {
  const found = result.rolls.find((candidate) => candidate.color === color)
  assert.ok(found, `${color} rolled`)
  return found
}

// A column on the right face from the back to the front edge, then over the edge onto the front face.
const column = [at('+x:1,0'), at('+x:1,1'), at('+x:1,2'), at('+z:2,1')]
const elsewhere = at('-y:0,0')

test('each tip turns the world by its T and the face the player tips towards becomes the floor', () => {
  const floors: Record<Direction, Vec> = { down: [0, 0, 1], up: [0, 0, -1], right: [1, 0, 0], left: [-1, 0, 0] }
  const level = cube({ marbles: { red: elsewhere }, holes: { red: at('+y:0,0') } })
  for (const direction of ['down', 'up', 'right', 'left'] as const) {
    const result = tipFromStart(level, direction)
    assert.deepEqual(result.turn, turns[direction])
    assert.deepEqual(result.state.rotation, turns[direction])
    assert.deepEqual(result.gravity, floors[direction], direction)
  }
  assert.deepEqual(turns.down, [[1, 0, 0], [0, 0, -1], [0, 1, 0]])
  assert.deepEqual(turns.up, [[1, 0, 0], [0, 0, 1], [0, -1, 0]])
  assert.deepEqual(turns.right, [[0, 1, 0], [-1, 0, 0], [0, 0, 1]])
  assert.deepEqual(turns.left, [[0, -1, 0], [1, 0, 0], [0, 0, 1]])
})

test('tips compose as R ← T · R and gravity is Rᵀ · (0, −1, 0)', () => {
  const board = readLevel(cube({ marbles: { red: elsewhere }, holes: { red: at('+y:0,0') } }))
  const first = tip(board, board.start, 'right')
  const second = tip(board, first.state, 'down')
  assert.deepEqual(second.state.rotation, multiply(turns.down, turns.right))
  // After right (floor = right face) a tip down brings the front face down (docs/game/PROTOTYPE.md, level 4 step 2).
  assert.deepEqual(second.gravity, [0, 0, 1])
  assert.deepEqual(gravityOf(identity), [0, -1, 0])
  // Tipping back does not undo a tip: right then left gives the start rotation again.
  assert.deepEqual(tip(board, first.state, 'left').state.rotation, identity)
})

test('a marble on a horizontal cell stands, on the floor and on the ceiling', () => {
  const floorMarble = at('-z:1,1')
  const level = cube({
    grooves: chain(floorMarble, at('-z:2,1')),
    marbles: { red: floorMarble },
    holes: { red: at('-z:2,1') },
  })
  const up = tipFromStart(level, 'up')
  assert.deepEqual(rollOf(up, 'red'), { color: 'red', group: 0, path: [floorMarble], end: 'resting' })
  const ceilingMarble = at('+z:1,1')
  const ceiling = tipFromStart(cube({ grooves: chain(ceilingMarble, at('+z:1,0')), marbles: { red: ceilingMarble }, holes: { red: at('+z:1,0') } }), 'up')
  assert.equal(rollOf(ceiling, 'red').end, 'resting')
})

test('a marble on a vertical cell rolls with gravity until its groove ends', () => {
  const result = tipFromStart(cube({ grooves: chain(column[0], column[1]), marbles: { red: column[0] }, holes: { red: elsewhere } }), 'down')
  assert.deepEqual(rollOf(result, 'red'), { color: 'red', group: 0, path: [column[0], column[1]], end: 'grooveEnd' })
  assert.deepEqual(result.state.marbles, { red: column[1] })
  assert.equal(result.outcome, 'playing')
})

test('a marble rolls over the edge and stops on the floor', () => {
  const result = tipFromStart(cube({ grooves: chain(...column), marbles: { red: column[0] }, holes: { red: elsewhere } }), 'down')
  assert.deepEqual(rollOf(result, 'red'), { color: 'red', group: 0, path: column, end: 'landed' })
})

test('a marble that rolls into a trap falls and the tip is lost', () => {
  const result = tipFromStart(
    cube({ grooves: chain(...column), marbles: { red: column[0] }, holes: { red: elsewhere }, traps: [column[2]] }),
    'down',
  )
  assert.deepEqual(rollOf(result, 'red'), { color: 'red', group: 0, path: column.slice(0, 3), end: 'fell' })
  assert.equal(result.outcome, 'lost')
  assert.deepEqual(result.state, { rotation: turns.down, marbles: {}, lost: true })
})

test('a marble sinks only into the hole of its colour; it rolls over another colour\'s hole and may stop on it', () => {
  const blue = at('-y:2,2')
  const over = tipFromStart(cube({ grooves: chain(...column), marbles: { red: column[0], blue }, holes: { red: elsewhere, blue: column[1] } }), 'down')
  assert.equal(rollOf(over, 'red').end, 'landed')
  assert.deepEqual(over.state.marbles, { red: column[3], blue })

  const stopOn = tipFromStart(cube({ grooves: chain(column[0], column[1]), marbles: { red: column[0], blue }, holes: { red: elsewhere, blue: column[1] } }), 'down')
  assert.equal(rollOf(stopOn, 'red').end, 'grooveEnd')
  assert.deepEqual(stopOn.state.marbles, { red: column[1], blue }, 'red stands on the blue hole and stays on the body')

  const own = tipFromStart(cube({ grooves: chain(...column), marbles: { red: column[0] }, holes: { red: column[1] } }), 'down')
  assert.deepEqual(rollOf(own, 'red'), { color: 'red', group: 0, path: column.slice(0, 2), end: 'sunk' })
  assert.equal(own.outcome, 'won', 'the last marble sinking wins')
})

test('a marble above another in one groove stops right behind it, the lower one moves first', () => {
  const result = tipFromStart(cube({ grooves: chain(...column), marbles: { red: column[0], blue: column[1] }, holes: { red: elsewhere, blue: at('-y:2,2') } }), 'down')
  assert.deepEqual(result.rolls, [
    { color: 'blue', group: 0, path: column.slice(1), end: 'landed' },
    { color: 'red', group: 1, path: column.slice(0, 3), end: 'blockedByMarble', blockedBy: 'blue' },
  ])
  assert.deepEqual(result.state.marbles, { red: column[2], blue: column[3] })
})

test('a marble above another rolls on into the cell the lower one left by sinking', () => {
  const result = tipFromStart(cube({ grooves: chain(...column), marbles: { red: column[0], blue: column[1] }, holes: { red: elsewhere, blue: column[2] } }), 'down')
  assert.deepEqual(result.rolls, [
    { color: 'blue', group: 0, path: column.slice(1, 3), end: 'sunk' },
    { color: 'red', group: 1, path: column, end: 'landed' },
  ])
  assert.deepEqual(result.state.marbles, { red: column[3] })
  assert.equal(result.outcome, 'playing')
})

// The front-top-right corner cell of the floor after a tip down is reached from the top face and from the right face.
const corner = at('+z:2,2')
const fromTop = at('+y:2,2')
const fromRight = at('+x:2,2')

test('two marbles heading for one corner: the lower one takes it, the higher one stops before it', () => {
  const higher = at('+x:2,1')
  const result = tipFromStart(
    cube({ grooves: [...chain(fromTop, corner), ...chain(higher, fromRight, corner)], marbles: { red: fromTop, blue: higher }, holes: { red: elsewhere, blue: at('-y:2,2') } }),
    'down',
  )
  assert.deepEqual(result.rolls, [
    { color: 'red', group: 0, path: [fromTop, corner], end: 'landed' },
    { color: 'blue', group: 1, path: [higher, fromRight], end: 'blockedByMarble', blockedBy: 'red' },
  ])
})

test('two marbles of the same height heading for one corner collide and both stay before it', () => {
  const grooves = [...chain(fromTop, corner), ...chain(fromRight, corner)]
  const expected = [
    { color: 'red', group: 0, path: [fromTop], end: 'collided', collidedAt: corner },
    { color: 'blue', group: 0, path: [fromRight], end: 'collided', collidedAt: corner },
  ]
  const plain = tipFromStart(cube({ grooves, marbles: { red: fromTop, blue: fromRight }, holes: { red: elsewhere, blue: at('-y:2,2') } }), 'down')
  assert.deepEqual(plain.rolls, expected)
  assert.deepEqual(plain.state.marbles, { red: fromTop, blue: fromRight })

  // The same when the corner is a trap or the hole of one of them: nobody falls, nobody sinks.
  const trap = tipFromStart(cube({ grooves, marbles: { red: fromTop, blue: fromRight }, holes: { red: elsewhere, blue: at('-y:2,2') }, traps: [corner] }), 'down')
  assert.deepEqual(trap.rolls, expected)
  assert.equal(trap.outcome, 'playing')
  const hole = tipFromStart(cube({ grooves, marbles: { red: fromTop, blue: fromRight }, holes: { red: elsewhere, blue: corner } }), 'down')
  assert.deepEqual(hole.rolls, expected)
  assert.deepEqual(hole.state.marbles, { red: fromTop, blue: fromRight })
})

test('a tip that moves no marble is a valid tip: the body turns and the move counts', () => {
  const level = cube({ grooves: chain(...column), marbles: { red: column[0] }, holes: { red: elsewhere } })
  const { attempt, tip: result } = play(startAttempt(level), 'up')
  assert.deepEqual(result.rolls, [{ color: 'red', group: 0, path: [column[0]], end: 'grooveEnd' }])
  assert.deepEqual(attempt.state, { rotation: turns.up, marbles: { red: column[0] }, lost: false })
  assert.equal(attempt.moves, 1)
})

test('a fall and the last marble sinking in one tip lose: the loss wins over the win', () => {
  const blueColumn = [at('+x:0,0'), at('+x:0,1'), at('+x:0,2')]
  const result = tipFromStart(
    cube({
      grooves: [...chain(...column), ...chain(...blueColumn)],
      marbles: { red: column[0], blue: blueColumn[0] },
      holes: { red: elsewhere, blue: blueColumn[2] },
      traps: [column[3]],
    }),
    'down',
  )
  assert.equal(rollOf(result, 'blue').end, 'sunk')
  assert.equal(rollOf(result, 'red').end, 'fell')
  assert.equal(result.outcome, 'lost')
})

test('the last marble sinking wins, an earlier one does not', () => {
  const blueColumn = [at('+x:0,0'), at('+x:0,1')]
  const level = cube({
    grooves: [...chain(...blueColumn), ...chain(at('+y:1,1'), at('+y:1,2'), at('+z:1,2'))],
    marbles: { red: at('+y:1,1'), blue: blueColumn[0] },
    holes: { red: at('+z:1,2'), blue: blueColumn[1] },
  })
  const board = readLevel(level)
  const bothSink = tip(board, board.start, 'down')
  assert.deepEqual(bothSink.rolls.map(({ color, end }) => [color, end]), [['red', 'sunk'], ['blue', 'sunk']])
  assert.equal(bothSink.outcome, 'won')
  assert.deepEqual(bothSink.state.marbles, {})

  const onlyBlueSinks = tip(board, { ...board.start, marbles: { red: at('-y:1,1'), blue: blueColumn[0] } }, 'down')
  assert.equal(rollOf(onlyBlueSinks, 'blue').end, 'sunk')
  assert.equal(onlyBlueSinks.outcome, 'playing')
  const lastSinks = tip(board, { ...board.start, marbles: { red: at('+y:1,1') } }, 'down')
  assert.equal(lastSinks.outcome, 'won')
})

test('a level starts at rest only when the starting gravity moves no marble', () => {
  assert.ok(startsAtRest(readLevel(cube({ grooves: chain(...column), marbles: { red: column[0] }, holes: { red: elsewhere } }))))
  const onTop = at('+y:1,1')
  assert.ok(startsAtRest(readLevel(cube({ grooves: chain(onTop, at('+y:1,2')), marbles: { red: onTop }, holes: { red: elsewhere } }))))
  // On the right face with a groove leading down: it would roll at once.
  const restless = cube({ grooves: chain(at('+x:1,1'), at('+x:0,1')), marbles: { red: at('+x:1,1') }, holes: { red: elsewhere } })
  assert.equal(startsAtRest(readLevel(restless)), false)
  // A marble right below holds the one above.
  const held = cube({ grooves: chain(at('+x:2,1'), at('+x:1,1'), at('+x:0,1')), marbles: { red: at('+x:2,1'), blue: at('+x:1,1') }, holes: { red: elsewhere, blue: at('-y:2,2') } })
  assert.equal(startsAtRest(readLevel(held)), false, 'blue itself rolls down')
  const resting = cube({ grooves: chain(at('+x:2,1'), at('+x:1,1')), marbles: { red: at('+x:2,1'), blue: at('+x:1,1') }, holes: { red: elsewhere, blue: at('-y:2,2') } })
  assert.ok(startsAtRest(readLevel(resting)))
})

test('levels phase P cannot play are refused', () => {
  const level = cube({ marbles: { red: elsewhere }, holes: { red: at('+y:0,0') } })
  assert.throws(() => readLevel({ ...level, body: { kind: 'polycube', cellsPerEdge: 3, voxels: [[0, 0, 0]] } }), /Only the cube/)
  assert.throws(() => readLevel({ ...level, oneWay: [] }), /not playable in phase P/)
  assert.throws(() => readLevel({ ...level, holes: {} }), /exactly one hole/)
  assert.throws(() => readLevel({ ...level, traps: ['+w@1,1,1'] }), /Not a cell id/)
})

// docs/game/PROTOTYPE.md, "Úrovně 1–6 výstup řešiče": every step of every level, replayed by these rules.
interface Step {
  direction: Direction
  floor: string
  marbles: Map<string, { path: string[]; sinks: boolean }>
}

function walkthrough(): Map<number, Step[]> {
  const text = readFileSync(new URL('../../../docs/game/PROTOTYPE.md', import.meta.url), 'utf8')
  const levels = new Map<number, Step[]>()
  let current: Step[] = []
  for (const line of text.split('\n')) {
    const header = /^ L(\d) \{/.exec(line)
    if (header) levels.set(Number(header[1]), (current = []))
    const step = /^ \d+\. (\w+) → floor (\w+); (.*?) {2}\|/.exec(line)
    if (!step) continue
    const marbles = new Map<string, { path: string[]; sinks: boolean }>()
    for (const part of step[3].split('; ')) {
      const [color, ...cells] = part.replace(' (sinks)', '').split(/ → | /)
      marbles.set(color, { path: cells.map(at), sinks: part.endsWith('(sinks)') })
    }
    current.push({ direction: step[1] as Direction, floor: step[2], marbles })
  }
  return levels
}

const floorNormals: Record<string, Vec> = {
  front: [0, 0, 1],
  back: [0, 0, -1],
  right: [1, 0, 0],
  left: [-1, 0, 0],
  top: [0, 1, 0],
  bottom: [0, -1, 0],
}

test('the walkthrough of docs/game/PROTOTYPE.md matches the rules step by step, levels 3 and 6 included', () => {
  const prototype: { level: Level; solution: Direction[] }[] = JSON.parse(
    readFileSync(new URL('../../../docs/game/prototype-levels.json', import.meta.url), 'utf8'),
  )
  const steps = walkthrough()
  assert.deepEqual([...steps.keys()], [1, 2, 3, 4, 5, 6])
  prototype.forEach(({ level, solution }, index) => {
    const expected = steps.get(index + 1) ?? []
    assert.deepEqual(expected.map(({ direction }) => direction), solution, `level ${index + 1} solution`)
    let attempt = startAttempt(level)
    expected.forEach(({ direction, floor, marbles }, stepIndex) => {
      const where = `level ${index + 1} step ${stepIndex + 1}`
      const result = play(attempt, direction)
      attempt = result.attempt
      assert.deepEqual(result.tip.gravity, floorNormals[floor], `${where} floor`)
      const actual = new Map(result.tip.rolls.map(({ color, path, end }) => [color, { path: [...path], sinks: end === 'sunk' }]))
      assert.deepEqual(actual, marbles, where)
    })
    assert.equal(attempt.moves, solution.length)
    assert.equal(outcomeOf(attempt.state), 'won', `level ${index + 1} is won`)
  })
})
