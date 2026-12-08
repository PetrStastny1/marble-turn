import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play, startAttempt } from '../logic/attempt.ts'
import type { Attempt } from '../logic/attempt.ts'
import type { Direction } from '../logic/geometry.ts'
import type { Level, Tip } from '../logic/rules.ts'
import levels from '../levels/levels.json' with { type: 'json' }
import { fallMs, paceFor, sinkMs, tipMotion, winMotion, winMs, winReportMs } from './motion.ts'
import type { Motion } from './motion.ts'
import type { MarbleScene } from './scene.ts'

/** A scene that only records what the motion asked of it: the timing is under test here, not the drawing. */
function recordingScene() {
  const calls: { name: string; args: unknown[] }[] = []
  const scene = new Proxy({} as MarbleScene, {
    get: (_, name) => (...args: unknown[]) => calls.push({ name: String(name), args }),
  })
  return { scene, calls, named: (name: string) => calls.filter((call) => call.name === name) }
}

/** The tips of `moves` from the start of level `number`, each with the state before it. */
function tipsOf(number: number, moves: readonly Direction[]): { before: Attempt; tip: Tip }[] {
  let attempt = startAttempt(levels[number - 1].level as Level)
  return moves.map((direction) => {
    const before = attempt
    const result = play(attempt, direction)
    attempt = result.attempt
    return { before, tip: result.tip }
  })
}

/** BRIEF §8: `msPerCell` per cell, the whole roll at most 600 ms, the first cell taking two cell times. */
function rollMs(cells: number, msPerCell: number) {
  return (cells + 1) * Math.min(msPerCell, 600 / (cells + 1))
}

function playThrough(motion: Motion) {
  for (let elapsed = 0; elapsed <= motion.duration; elapsed += 10) motion.show(elapsed)
  motion.show(motion.duration)
}

test('a tip turns in 240 ms, settles and rolls 70 ms per cell; the marble sinks for 260 ms', () => {
  const [{ before, tip }] = tipsOf(1, ['down'])
  const { scene, named } = recordingScene()
  const motion = tipMotion(scene, before.state, tip, paceFor(false))
  const cells = tip.rolls[0].path.length - 1
  assert.equal(tip.rolls[0].end, 'sunk')
  assert.equal(motion.duration, 240 + rollMs(cells, 70) + sinkMs)
  assert.deepEqual(motion.cues, [{ at: 240 + rollMs(cells, 70), cue: { kind: 'sink', color: 'red' } }])
  playThrough(motion)
  const scales = named('setBodyScale').map(({ args }) => args[0] as number)
  assert.ok(Math.min(...scales) < 0.99 && Math.min(...scales) >= 0.98, 'the body settles to 0.98')
  assert.equal(scales.at(-1), 1)
})

test('reduced motion turns in 120 ms, rolls 40 ms per cell and does not settle', () => {
  const [{ before, tip }] = tipsOf(1, ['down'])
  const { scene, named } = recordingScene()
  const motion = tipMotion(scene, before.state, tip, paceFor(true))
  const cells = tip.rolls[0].path.length - 1
  assert.equal(motion.duration, 120 + rollMs(cells, 40) + sinkMs)
  playThrough(motion)
  assert.deepEqual(named('setBodyScale'), [])
})

test('a fall into a trap lasts 500 ms and darkens the scene by the end', () => {
  const [, { before, tip }] = tipsOf(3, ['down', 'up'])
  const { scene, named } = recordingScene()
  const motion = tipMotion(scene, before.state, tip, paceFor(false))
  assert.equal(tip.outcome, 'lost')
  assert.deepEqual(motion.cues.map(({ cue }) => cue.kind), ['fall'])
  assert.equal(motion.duration, motion.cues[0].at + fallMs)
  playThrough(motion)
  assert.equal(named('setDim').at(-1)?.args[0], 1)
  assert.ok(named('setTrapGlow').some(({ args }) => (args[0] as number) > 0.9), 'the trap pulses')
})

test('the win spins with confetti for 900 ms and reports at 300 ms; reduced motion has neither', () => {
  const [{ tip }] = tipsOf(1, ['down'])
  const full = recordingScene()
  const motion = winMotion(full.scene, tip.state, paceFor(false))
  assert.equal(motion.duration, winMs)
  assert.deepEqual(motion.cues, [{ at: winReportMs, cue: { kind: 'report' } }])
  playThrough(motion)
  assert.ok(full.named('setConfetti').some(({ args }) => (args[0] as number) > 0 && (args[0] as number) < 1))
  assert.ok(full.named('setRotation').length > 0)

  const reduced = recordingScene()
  const still = winMotion(reduced.scene, tip.state, paceFor(true))
  assert.deepEqual(still.cues, [{ at: winReportMs, cue: { kind: 'report' } }])
  playThrough(still)
  assert.deepEqual(reduced.calls, [])
})

test('every tip of every solution keeps its cues in order and within the animation', () => {
  for (const [index, delivered] of levels.entries()) {
    for (const { before, tip } of tipsOf(index + 1, delivered.solution as Direction[])) {
      for (const reduced of [false, true]) {
        const motion = tipMotion(recordingScene().scene, before.state, tip, paceFor(reduced))
        const times = motion.cues.map(({ at }) => at)
        assert.deepEqual(times, [...times].sort((a, b) => a - b))
        assert.ok(times.every((at) => at >= 0 && at <= motion.duration), `level ${index + 1}`)
      }
    }
  }
})
