import assert from 'node:assert/strict'
import { test } from 'node:test'
import { elementSets, introductionPositions, orderCampaign } from './campaign.ts'
import type { LevelDescription, LevelGame } from './contract.ts'
import { generateLevels, seededRandom } from './generate.ts'

test('the plan introduces each element at its position and keeps newer ones out before it', () => {
  const twoElements = { order: ['ice', 'gate'], practiceLevels: 2 }
  assert.deepEqual([...introductionPositions(twoElements)], [['ice', 3], ['gate', 6]])
  assert.deepEqual(elementSets(twoElements), [[], ['ice'], ['ice', 'gate']])

  const description = (fingerprint: string, difficulty: number, elements: string[]): LevelDescription<string> => ({
    level: fingerprint,
    elements,
    fingerprint,
    difficulty,
    metrics: { solutionLength: 1, shortestSolutions: 1, states: 2, deadEndShare: 0, branching: 1 },
  })
  // The easiest levels use the newest element, so a plain difficulty sort would put them first.
  const pool = [
    description('g1', 1, ['ice', 'gate']),
    description('g2', 2, ['ice', 'gate']),
    description('i1', 3, ['ice']),
    description('i2', 4, ['ice']),
    description('p1', 5, []),
    description('p2', 6, []),
    description('p3', 7, []),
    description('i3', 8, ['ice']),
  ]
  const campaign = orderCampaign(pool, 7, twoElements)
  assert.deepEqual(
    campaign.map(({ description: { fingerprint }, introduces }) => (introduces ? `${fingerprint}:${introduces}` : fingerprint)),
    ['p1', 'p2', 'i1:ice', 'i2', 'p3', 'g2:gate', 'i3'],
  )
  assert.throws(() => orderCampaign(pool.slice(2), 7, twoElements), /No level left for position 6 introducing gate/)
})

test('the generator drops repeats, unsolvable and already solved candidates, and stops when it runs dry', () => {
  // Level n needs n moves; n = 0 is solved at the start, n = 5 can never be solved, mirrored levels repeat.
  const counting: LevelGame<{ steps: number; mirrored: boolean }, number, 'step'> = {
    puzzle: ({ steps }) => ({
      start: 0,
      moves: (state) => (state < 6 ? ['step'] : []),
      apply: (state) => state + 1,
      isSolved: (state) => steps !== 5 && state === steps,
      key: String,
    }),
    elements: () => [],
    fingerprint: ({ steps }) => String(steps),
    candidate: (random) => ({ steps: Math.floor(random() * 6), mirrored: random() < 0.5 }),
  }
  const options = { random: seededRandom(1), elementSets: [[]], maxStates: 100, maxCandidates: 500 }
  const levels = generateLevels(counting, { ...options, levelsPerSet: 4 })
  assert.deepEqual(levels.map(({ level }) => level.steps).sort(), [1, 2, 3, 4])
  assert.throws(() => generateLevels(counting, { ...options, levelsPerSet: 5 }), /Only 4 of 5 levels with \[\] after 500/)
})
