// The six fixed levels of phase P (BRIEF §5.2): `level` and `solution` come from docs/game/prototype-levels.json, the
// rest is measured again by the template's solver over this game's rules. Nothing is written by hand.

import { readFileSync } from 'node:fs'
import type { DeliveredLevel } from '../levels/contract.ts'
import { solve } from '../levels/solve.ts'
import { verifyDelivered } from '../levels/verify.ts'
import type { Direction } from '../../src/marble/logic/geometry.ts'
import type { Level } from '../../src/marble/logic/rules.ts'
import { marbleLevelGame } from './levelGame.ts'

/** One entry of docs/game/prototype-levels.json; the metrics there come from the prototype solver. */
export interface PrototypeLevel {
  number: number
  level: Level
  solution: Direction[]
  elements: string[]
  introduces?: string
  metrics: { solutionLength: number; shortestSolutions: number; states: number; deadEndShare: number }
}

export const prototypeFile = new URL('../../docs/game/prototype-levels.json', import.meta.url)
export const deliveredFile = new URL('../../src/marble/levels/levels.json', import.meta.url)
export const maxStates = 500_000

export function readPrototype(): PrototypeLevel[] {
  return JSON.parse(readFileSync(prototypeFile, 'utf8'))
}

/** The delivered levels as `levels:prototype` writes them; throws when they would not pass verification. */
export function buildPrototypeLevels(): DeliveredLevel<Level, Direction>[] {
  const introduced = new Set<string>()
  const levels = readPrototype().map(({ level, solution }, index): DeliveredLevel<Level, Direction> => {
    const result = solve(marbleLevelGame.puzzle(level), { maxStates })
    if (result.kind !== 'solved') throw new Error(`Prototype level ${index + 1}: ${result.kind} after ${result.states} states`)
    const elements = marbleLevelGame.elements(level)
    const introduces = elements.find((element) => !introduced.has(element))
    for (const element of elements) introduced.add(element)
    return {
      number: index + 1,
      level,
      solution,
      elements,
      ...(introduces === undefined ? {} : { introduces }),
      fingerprint: marbleLevelGame.fingerprint(level),
      metrics: result.metrics,
    }
  })
  const problems = verifyDelivered(marbleLevelGame, levels, { levelCount: levels.length, maxStates })
  if (problems.length > 0) throw new Error(problems.join('\n'))
  return levels
}
