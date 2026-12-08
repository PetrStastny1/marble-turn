// Marble Turn on the template's game contract (src/game/contract.ts): one attempt at a level over the rules in
// logic/, drawn by render/. The player tips the glass cube; the attempt ends when every marble sank (won) or one fell
// into a trap (lost), and the template shows the result.

import type { GameDefinition, GameInstance } from '../game/contract.ts'
import type { DeliveredLevel } from '../../tools/levels/contract.ts'
import { canUndo, play, restart as restartAttempt, stars, startAttempt, undo as undoAttempt } from './logic/attempt.ts'
import type { Attempt } from './logic/attempt.ts'
import type { Direction } from './logic/geometry.ts'
import { outcomeOf } from './logic/rules.ts'
import type { Level, State, Tip } from './logic/rules.ts'
import { levels } from './levels/index.ts'
import { createHud } from './render/hud.ts'
import { listen } from './render/input.ts'
import { showState, tipMotion, undoMotion } from './render/motion.ts'
import type { Motion } from './render/motion.ts'
import { createScene } from './render/scene.ts'

/** A tip asked for this close to the end of the running animation waits for it instead of being dropped (§4). */
const queueWindowMs = 150
/** A stalled frame (busy device, background tab) slows an animation down instead of skipping part of it. */
const longestFrameMs = 50
/** Pause before each move while the stored solution plays itself, so a viewer can follow it. */
const playbackPauseMs = 450

/** Development builds only: what the e2e tests read from a running level (described in AGENTS.md). */
export interface MarbleTestHook {
  /** No animation runs and no move waits: input now starts a tip at once. */
  idle(): boolean
  /** Time left of the running animation in ms, as the game's clock counts it; 0 when none runs. */
  remainingMs(): number
  /** The state of the attempt, as the rules see it. */
  state(): State | undefined
  /** Draw calls of the last rendered frame. */
  drawCalls(): number
}

declare global {
  interface Window {
    /** Set while the game exists, in development builds only. */
    __marbleTest?: MarbleTestHook
  }
}

interface Play {
  number: number
  delivered: DeliveredLevel<Level, Direction>
  attempt: Attempt
  /** The tips Undo can still play backwards, in step with `attempt.history`. */
  tips: Tip[]
  /** The attempt reported its outcome; nothing more is played. */
  finished: boolean
}

interface Running {
  motion: Motion
  elapsed: number
  done(): void
}

interface Playback {
  remaining: Direction[]
  wait: number
  resolve(): void
  reject(error: Error): void
}

export const marbleGame: GameDefinition<null> = {
  levelCount: levels.length,
  betterScore: 'lower',
  storage: { initial: () => null, parse: () => null },
  create(host, services): GameInstance {
    const area = document.createElement('div')
    area.className = 'marble-game'
    const scene = createScene()
    scene.canvas.setAttribute('role', 'img')
    area.append(scene.canvas)

    let current: Play | undefined
    let running: Running | undefined
    let queued: Direction | undefined
    let playback: Playback | undefined
    let paused = false
    let frame: number | undefined
    let lastFrameTime: number | undefined

    const busy = () => running !== undefined || playback !== undefined
    const schedule = () => {
      if (frame === undefined && !paused && busy()) frame = requestAnimationFrame(tick)
    }
    const stopLoop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      frame = undefined
      lastFrameTime = undefined
    }

    const showHud = (game: Play) =>
      hud.show({
        level: game.number,
        moves: game.attempt.moves,
        threeStars: game.delivered.metrics.solutionLength,
        canUndo: !game.finished && canUndo(game.attempt),
      })

    const animate = (motion: Motion, done: () => void) => {
      running = { motion, elapsed: 0, done }
      motion.show(0)
      scene.render()
      schedule()
    }

    const finish = (game: Play) => {
      game.finished = true
      queued = undefined
      showHud(game)
      services.gameplayStop()
      const outcome = outcomeOf(game.attempt.state)
      // WP3: the win spin with confetti and the fall with the darkened scene come before the report.
      if (outcome === 'won') {
        services.sound.play('win')
        services.haptics.pulse('success')
        services.reportOutcome({
          kind: 'won',
          level: game.number,
          stars: stars(game.attempt.moves, game.delivered.metrics.solutionLength),
          score: game.attempt.moves,
        })
        playback?.resolve()
      } else {
        services.sound.play('blocked')
        services.haptics.pulse('failure')
        services.reportOutcome({ kind: 'lost', level: game.number })
        playback?.reject(new Error('The solution playback lost the level'))
      }
      playback = undefined
    }

    const startTip = (game: Play, direction: Direction) => {
      const before = game.attempt.state
      const result = play(game.attempt, direction)
      game.attempt = result.attempt
      game.tips.push(result.tip)
      showHud(game)
      services.sound.play('move')
      services.haptics.pulse('tap')
      animate(tipMotion(scene, before, result.tip), () => {
        if (outcomeOf(game.attempt.state) !== 'playing') {
          finish(game)
          return
        }
        if (result.tip.rolls.some(({ end }) => end === 'sunk')) services.sound.play('star')
        const waiting = queued
        queued = undefined
        if (waiting) startTip(game, waiting)
      })
    }

    /** The player's tip: now, after the running animation if it ends within 150 ms, or not at all. */
    const tip = (direction: Direction) => {
      if (!current || current.finished || paused || playback) return
      if (running) {
        if (queued === undefined && running.motion.duration - running.elapsed <= queueWindowMs) queued = direction
        return
      }
      startTip(current, direction)
    }

    const undo = () => {
      const game = current
      if (!game || game.finished || paused || playback || running || !canUndo(game.attempt)) return
      const after = game.attempt.state
      game.attempt = undoAttempt(game.attempt)
      const last = game.tips.pop()!
      showHud(game)
      services.sound.play('move')
      animate(undoMotion(scene, after, last, game.attempt.state), () => {})
    }

    /** The player's Restart: the start state with the move counter at 0, ignored during an animation. */
    const restartByPlayer = () => {
      const game = current
      if (!game || game.finished || paused || playback || running) return
      game.attempt = restartAttempt(game.attempt)
      game.tips = []
      showState(scene, game.attempt.state, game.attempt.board.colors)
      showHud(game)
      scene.render()
    }

    function tick(time: number) {
      frame = undefined
      const delta = lastFrameTime === undefined ? 0 : Math.min(time - lastFrameTime, longestFrameMs)
      lastFrameTime = time
      if (running) {
        const active = running
        active.elapsed = Math.min(active.elapsed + delta, active.motion.duration)
        active.motion.show(active.elapsed)
        if (active.elapsed === active.motion.duration) {
          running = undefined
          active.done()
        }
      } else if (playback && current) {
        playback.wait -= delta
        if (playback.wait <= 0) {
          playback.wait = playbackPauseMs
          const next = playback.remaining.shift()
          if (next) startTip(current, next)
        }
      }
      scene.render()
      if (busy()) schedule()
      else lastFrameTime = undefined
    }

    const cancelPlayback = () => {
      playback?.reject(new Error('The solution playback was interrupted'))
      playback = undefined
    }

    const begin = (number: number) => {
      const delivered = levels[number - 1]
      if (!delivered) throw new RangeError(`There is no level ${number}`)
      cancelPlayback()
      stopLoop()
      running = undefined
      queued = undefined
      const game: Play = { number, delivered, attempt: startAttempt(delivered.level), tips: [], finished: false }
      current = game
      scene.build(game.attempt.board)
      showState(scene, game.attempt.state, game.attempt.board.colors)
      showHud(game)
      scene.render()
      // WP3: the body appears (scale 0.9 → 1, 300 ms) before the level waits for the player.
      services.gameplayStart()
    }

    const hud = createHud(services.text, { tip, undo, restart: restartByPlayer })
    area.append(hud.element)
    host.append(area)
    const stopListening = listen(area, {
      tip,
      undo,
      restart: restartByPlayer,
      listening: () => current !== undefined && !current.finished && !paused,
    })

    const applyTexts = () => {
      scene.canvas.setAttribute('aria-label', services.text('gameArea'))
      hud.applyTexts()
    }
    applyTexts()

    if (import.meta.env.DEV) {
      window.__marbleTest = {
        idle: () => !running && queued === undefined,
        remainingMs: () => (running ? running.motion.duration - running.elapsed : 0),
        state: () => current?.attempt.state,
        drawCalls: () => scene.drawCalls(),
      }
    }

    return {
      async startLevel(number) {
        begin(number)
      },
      restart() {
        if (current) begin(current.number)
      },
      pause() {
        paused = true
        stopLoop()
      },
      resume() {
        paused = false
        schedule()
      },
      resize(viewport) {
        hud.place(scene.resize(viewport))
        scene.render()
      },
      languageChanged: applyTexts,
      destroy() {
        cancelPlayback()
        stopLoop()
        stopListening()
        scene.dispose()
        area.remove()
        if (import.meta.env.DEV) delete window.__marbleTest
      },
      playSolution() {
        if (!current) return Promise.reject(new Error('No level is started'))
        begin(current.number)
        const solution = current.delivered.solution
        return new Promise((resolve, reject) => {
          playback = { remaining: [...solution], wait: playbackPauseMs, resolve, reject }
          schedule()
        })
      },
    }
  },
}
