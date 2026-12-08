// One attempt at a level: the current state, Undo history and the move counter (BRIEF §3.5), and the stars (§7).
// Pure and immutable: every function returns a new attempt.

import type { Direction } from './geometry.ts'
import { outcomeOf, readLevel, tip } from './rules.ts'
import type { Board, Level, State, Tip } from './rules.ts'

export interface Attempt {
  board: Board
  state: State
  /** The states before each tip that Undo can still return to, oldest first. */
  history: readonly State[]
  /** Tips made since the start or the last Restart, undone ones included; the stars count these. */
  moves: number
}

export function startAttempt(level: Level): Attempt {
  const board = readLevel(level)
  return { board, state: board.start, history: [], moves: 0 }
}

/** Tips the body. Only for an attempt still `playing` (`outcomeOf(attempt.state)`). */
export function play(attempt: Attempt, direction: Direction): { attempt: Attempt; tip: Tip } {
  const result = tip(attempt.board, attempt.state, direction)
  return {
    attempt: { ...attempt, state: result.state, history: [...attempt.history, attempt.state], moves: attempt.moves + 1 },
    tip: result,
  }
}

/** Undo exists while there is a tip to return and the attempt is not lost. */
export function canUndo(attempt: Attempt): boolean {
  return attempt.history.length > 0 && outcomeOf(attempt.state) !== 'lost'
}

/**
 * Returns the body and every marble (sunk ones too) to where they were before the last tip. The move counter stays:
 * Undo costs stars, not the attempt. Without `canUndo` the attempt is returned unchanged.
 */
export function undo(attempt: Attempt): Attempt {
  if (!canUndo(attempt)) return attempt
  return { ...attempt, state: attempt.history[attempt.history.length - 1], history: attempt.history.slice(0, -1) }
}

/** The starting state with the move counter at 0 and no history. */
export function restart(attempt: Attempt): Attempt {
  return { board: attempt.board, state: attempt.board.start, history: [], moves: 0 }
}

/** Most moves that still earn 2 stars for a level whose shortest solution has `shortest` moves. */
export function twoStarLimit(shortest: number): number {
  return shortest + Math.max(2, Math.ceil(shortest / 2))
}

/** Stars for a win in `moves` tips (BRIEF §7): 3 up to the shortest solution, 2 up to `twoStarLimit`, otherwise 1. */
export function stars(moves: number, shortest: number): 1 | 2 | 3 {
  if (moves <= shortest) return 3
  return moves <= twoStarLimit(shortest) ? 2 : 1
}
