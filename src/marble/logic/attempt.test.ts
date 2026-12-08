import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { canUndo, play, restart, stars, startAttempt, twoStarLimit, undo } from './attempt.ts'
import type { Attempt } from './attempt.ts'
import { identity, turns } from './geometry.ts'
import type { Direction } from './geometry.ts'
import { outcomeOf } from './rules.ts'
import type { Level } from './rules.ts'

const prototype: { level: Level; solution: Direction[] }[] = JSON.parse(
  readFileSync(new URL('../../../docs/game/prototype-levels.json', import.meta.url), 'utf8'),
)

function playAll(attempt: Attempt, moves: readonly Direction[]): Attempt {
  return moves.reduce((current, direction) => play(current, direction).attempt, attempt)
}

test('Undo returns the rotation and the marbles, sunk ones included, and keeps the move counter', () => {
  // Level 6: blue sinks in step 8.
  const { level, solution } = prototype[5]
  const beforeSinking = playAll(startAttempt(level), solution.slice(0, 7))
  const sunk = play(beforeSinking, solution[7]).attempt
  assert.equal(sunk.state.marbles.blue, undefined)

  const undone = undo(sunk)
  assert.deepEqual(undone.state, beforeSinking.state)
  assert.ok(undone.state.marbles.blue !== undefined)
  assert.equal(undone.moves, 8, 'the undone move still counts')
  assert.equal(undone.history.length, 7)

  // Undo all the way back to the start; the counter keeps every move made.
  const back = Array.from({ length: 7 }).reduce<Attempt>((current) => undo(current), undone)
  assert.deepEqual(back.state, startAttempt(level).state)
  assert.deepEqual(back.state.rotation, identity)
  assert.equal(canUndo(back), false)
  assert.equal(undo(back), back)
  assert.equal(play(back, 'right').attempt.moves, 9)
})

test('a lost attempt has no Undo', () => {
  // Level 3, step 2: tipping up instead of left drops the marble into the trap.
  const { level } = prototype[2]
  const lost = playAll(startAttempt(level), ['down', 'up'])
  assert.equal(outcomeOf(lost.state), 'lost')
  assert.equal(canUndo(lost), false)
  assert.equal(undo(lost), lost)
})

test('Restart returns to the start with the counter at 0 and no history', () => {
  const { level, solution } = prototype[3]
  const started = startAttempt(level)
  const played = playAll(started, solution.slice(0, 5))
  const restarted = restart(played)
  assert.deepEqual(restarted.state, started.state)
  assert.equal(restarted.moves, 0)
  assert.deepEqual(restarted.history, [])
  assert.equal(canUndo(restarted), false)

  const lost = playAll(startAttempt(prototype[2].level), ['down', 'up'])
  assert.deepEqual(restart(lost).state, startAttempt(prototype[2].level).state)
})

test('playing records the state before the tip and counts it', () => {
  const started = startAttempt(prototype[0].level)
  const { attempt, tip } = play(started, 'down')
  assert.deepEqual(attempt.history, [started.state])
  assert.equal(attempt.moves, 1)
  assert.deepEqual(attempt.state.rotation, turns.down)
  assert.equal(tip.outcome, 'won')
})

test('stars: 3 up to the shortest solution, 2 up to L + max(2, ceil(L / 2)), otherwise 1', () => {
  // L = 1: the 2-star limit is 1 + 2.
  assert.equal(twoStarLimit(1), 3)
  assert.deepEqual([1, 2, 3, 4].map((moves) => stars(moves, 1)), [3, 2, 2, 1])
  // L = 4: max(2, 2) = 2.
  assert.equal(twoStarLimit(4), 6)
  assert.deepEqual([4, 5, 6, 7].map((moves) => stars(moves, 4)), [3, 2, 2, 1])
  // L = 9 and 11: ceil(L / 2) takes over.
  assert.equal(twoStarLimit(9), 14)
  assert.deepEqual([9, 10, 14, 15].map((moves) => stars(moves, 9)), [3, 2, 2, 1])
  assert.equal(twoStarLimit(11), 17)
  assert.deepEqual([11, 12, 17, 18].map((moves) => stars(moves, 11)), [3, 2, 2, 1])
})

test('the logic stays pure: no Three.js, DOM, clock, randomness or storage', () => {
  const dir = new URL('./', import.meta.url)
  const sources = readdirSync(dir).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
  assert.ok(sources.length > 0)
  const forbidden = /from '(?:three|node:)[^']*'|\b(?:window|document|localStorage|sessionStorage|indexedDB|Date|performance|requestAnimationFrame)\b|Math\.random/
  for (const name of sources) {
    const code = readFileSync(new URL(name, dir), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
    assert.doesNotMatch(code, forbidden, name)
  }
})
