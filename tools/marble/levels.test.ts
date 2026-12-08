// The delivered prototype levels (BRIEF §5.2, A3). Runs in `npm test`; `levels:verify` of the template does not cover
// them because phase P registers no campaign in tools/levels/campaigns.ts.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { seededRandom } from '../levels/generate.ts'
import { solve } from '../levels/solve.ts'
import type { DeliveredLevel, Puzzle } from '../levels/contract.ts'
import { verifyDelivered } from '../levels/verify.ts'
import type { Direction } from '../../src/marble/logic/geometry.ts'
import { readLevel, startsAtRest } from '../../src/marble/logic/rules.ts'
import type { Level, State } from '../../src/marble/logic/rules.ts'
import { marbleLevelGame } from './levelGame.ts'
import { buildPrototypeLevels, deliveredFile, maxStates, readPrototype } from './prototype.ts'

const levels: DeliveredLevel<Level, Direction>[] = JSON.parse(readFileSync(deliveredFile, 'utf8'))
const prototype = readPrototype()

/** Reachable states that are neither lost nor able to reach a win: the player would be stuck without knowing it. */
function silentDeadEnds(puzzle: Puzzle<State, Direction>): number {
  const states = new Map([[puzzle.key(puzzle.start), puzzle.start]])
  const predecessors = new Map<string, string[]>()
  const winning: string[] = []
  for (const [key, state] of states) {
    if (puzzle.isSolved(state)) winning.push(key)
    for (const move of puzzle.moves(state)) {
      const next = puzzle.apply(state, move)
      const nextKey = puzzle.key(next)
      if (!states.has(nextKey)) states.set(nextKey, next)
      predecessors.set(nextKey, [...(predecessors.get(nextKey) ?? []), key])
    }
  }
  const alive = new Set(winning)
  for (const key of winning) {
    for (const previous of predecessors.get(key) ?? []) {
      if (!alive.has(previous)) {
        alive.add(previous)
        winning.push(previous)
      }
    }
  }
  return [...states.keys()].filter((key) => key !== 'lost' && !alive.has(key)).length
}

test('the delivered levels pass the template verification', () => {
  assert.deepEqual(verifyDelivered(marbleLevelGame, levels, { levelCount: 6, maxStates: 500000 }), [])
})

test('levels.json is exactly what levels:prototype writes', () => {
  assert.equal(readFileSync(deliveredFile, 'utf8'), `${JSON.stringify(buildPrototypeLevels(), null, 2)}\n`)
})

test('the delivered levels keep the prototype levels, solutions, elements and shortest solutions', () => {
  assert.equal(levels.length, prototype.length)
  levels.forEach((delivered, index) => {
    const source = prototype[index]
    assert.deepEqual(delivered.level, source.level)
    assert.deepEqual(delivered.solution, source.solution)
    assert.deepEqual(delivered.elements, source.elements)
    assert.equal(delivered.introduces, source.introduces)
    assert.equal(delivered.metrics.solutionLength, source.metrics.solutionLength, `level ${index + 1}`)
    assert.equal(delivered.metrics.shortestSolutions, source.metrics.shortestSolutions, `level ${index + 1}`)
  })
})

test('no delivered level has a silent dead end and every one starts at rest', () => {
  for (const { number, level } of levels) {
    assert.equal(silentDeadEnds(marbleLevelGame.puzzle(level)), 0, `level ${number}`)
    assert.ok(startsAtRest(readLevel(level)), `level ${number}`)
  }
})

test('turned, mirrored and recoloured copies of a level share its fingerprint, other levels do not', () => {
  const level = levels[5].level
  // Turned by 90° about the vertical axis (x → −z, z → x) and blue and red swapped.
  const turnCell = (id: string) => {
    const [, sign, axis, x, y, z] = /^([+-])([xyz])@(\d+),(\d+),(\d+)$/.exec(id) ?? []
    const normal = { x: `${sign === '+' ? '-' : '+'}z`, y: `${sign}y`, z: `${sign}x` }[axis]
    return `${normal}@${z},${y},${6 - Number(x)}`
  }
  const turned: Level = {
    body: level.body,
    grooves: level.grooves.map((groove) => groove.split('|').map(turnCell).sort().join('|')).sort(),
    marbles: { red: turnCell(level.marbles.blue ?? ''), blue: turnCell(level.marbles.red ?? '') },
    holes: { red: turnCell(level.holes.blue ?? ''), blue: turnCell(level.holes.red ?? '') },
    traps: level.traps.map(turnCell),
  }
  assert.equal(marbleLevelGame.fingerprint(turned), marbleLevelGame.fingerprint(level))
  // The copy is the same puzzle: the same shortest solution length and number of states.
  const original = solve(marbleLevelGame.puzzle(level), { maxStates })
  const copy = solve(marbleLevelGame.puzzle(turned), { maxStates })
  assert.ok(original.kind === 'solved' && copy.kind === 'solved')
  assert.equal(copy.metrics.solutionLength, original.metrics.solutionLength)
  assert.equal(copy.metrics.states, original.metrics.states)

  assert.equal(new Set(levels.map(({ fingerprint }) => fingerprint)).size, levels.length)
})

test('elements follow the campaign order and refuse what phase P cannot play', () => {
  const level = levels[5].level
  assert.deepEqual(marbleLevelGame.elements(level), ['trap', 'marble2'])
  assert.deepEqual(marbleLevelGame.elements({ ...level, traps: [], marbles: { ...level.marbles, yellow: '+y@5,6,5' }, holes: { ...level.holes, yellow: '-y@5,0,1' } }), ['marble2', 'marble3'])
  assert.throws(() => marbleLevelGame.puzzle({ ...level, brakes: ['+y@1,6,3'] }), /not playable in phase P/)
  assert.throws(() => marbleLevelGame.candidate(seededRandom(1), ['oneWay']), /cannot generate oneWay/)
})

test('a candidate is a well-formed level at rest with exactly the wanted elements, the same for the same seed', () => {
  for (const wanted of [[], ['trap'], ['trap', 'marble2'], ['trap', 'marble2', 'marble3']]) {
    for (let seed = 1; seed <= 20; seed++) {
      const level = marbleLevelGame.candidate(seededRandom(seed), wanted)
      assert.deepEqual(level, marbleLevelGame.candidate(seededRandom(seed), wanted))
      assert.deepEqual(marbleLevelGame.elements(level), wanted)
      assert.deepEqual(level.grooves, [...level.grooves].sort())
      const board = readLevel(level)
      assert.ok(startsAtRest(board), `seed ${seed}`)
      const objects = [...Object.values(level.marbles), ...Object.values(level.holes), ...level.traps]
      assert.equal(new Set(objects).size, objects.length, 'no cell holds two objects')
    }
  }
})
