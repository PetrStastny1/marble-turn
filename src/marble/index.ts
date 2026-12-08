// Marble Turn on the template's game contract (src/game/contract.ts): one attempt at a level over the rules in
// logic/, drawn by render/. The player tips the glass cube; the attempt ends when every marble sank (won) or one fell
// into a trap (lost), and the template shows the result.

import type { Effect } from '../audio/contract.ts'
import type { GameDefinition, GameInstance } from '../game/contract.ts'
import type { HapticPattern } from '../haptics/contract.ts'
import type { DeliveredLevel } from '../../tools/levels/contract.ts'
import { canUndo, play, restart as restartAttempt, stars, startAttempt, undo as undoAttempt } from './logic/attempt.ts'
import type { Attempt } from './logic/attempt.ts'
import type { Direction } from './logic/geometry.ts'
import { outcomeOf } from './logic/rules.ts'
import type { Color, Level, State, Tip } from './logic/rules.ts'
import { levels } from './levels/index.ts'
import { createHud } from './render/hud.ts'
import { listen } from './render/input.ts'
import {
  holeLightMotion,
  introMotion,
  paceFor,
  showState,
  tipMotion,
  trapFlashMotion,
  undoMotion,
  winMotion,
} from './render/motion.ts'
import type { Cue, Motion } from './render/motion.ts'
import { createScene } from './render/scene.ts'
import { createTitleScene } from './title.ts'

/** A tip asked for this close to the end of the running animation waits for it instead of being dropped (§4). */
const queueWindowMs = 150
/** A stalled frame (busy device, background tab) slows an animation down instead of skipping part of it. */
const longestFrameMs = 50
/** Pause before each move while the stored solution plays itself, so a viewer can follow it. */
const playbackPauseMs = 450
/** One turn of the swirl in a trap (BRIEF §9.3). */
const vortexTurnMs = 4000

/**
 * Teaching without text (BRIEF §6): after this long without input the hand shows the next move of the level's
 * solution, for its first `moves` moves, as long as the player followed it and used no Undo.
 */
const hints: Readonly<Record<number, { idleMs: number; moves: number; pulseArrow: boolean }>> = {
  1: { idleMs: 1500, moves: 1, pulseArrow: true },
  2: { idleMs: 4000, moves: 2, pulseArrow: false },
}
/** The level that introduces traps: they flash when it starts. */
const trapLevel = 3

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
  /** How long the level has waited for the player since the last action, by the game's clock. */
  waitedMs(): number
  /**
   * What the game asked of the template and showed, in order: `sound <effect>`, `haptic <pattern>`, `gameplayStart`,
   * `gameplayStop`, `trapFlash`.
   */
  feedback(): readonly string[]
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
  /** The attempt reached its outcome; nothing more is played. */
  finished: boolean
  /** Marbles the HUD shows as sunk: a tip's marble counts once the animation sank it, not when the tip starts. */
  sunk: Set<Color>
}

/** A motion on the game's clock; `cue` answers its cues, `done` follows its end. */
interface Running {
  motion: Motion
  elapsed: number
  fired: number
  cue(cue: Cue): void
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
  createTitleScene,
  create(host, services): GameInstance {
    const area = document.createElement('div')
    area.className = 'marble-game'
    const scene = createScene()
    scene.canvas.setAttribute('role', 'img')
    area.append(scene.canvas)

    let current: Play | undefined
    /** The animation input waits for: a tip, Undo, the start of a level or the win. */
    let running: Running | undefined
    /** Animations input does not wait for: the light of a hole, the flash of the traps. */
    let effects: Running[] = []
    let queued: Direction | undefined
    let playback: Playback | undefined
    let paused = false
    let frame: number | undefined
    let lastFrameTime: number | undefined
    /** The game's clock: frames add their time, a pause adds none. */
    let clock = 0
    let waited = 0
    let hintShown = false

    const feedback: string[] = []
    const note = (entry: string) => {
      if (import.meta.env.DEV) feedback.push(entry)
    }
    const sound = (effect: Effect) => {
      services.sound.play(effect)
      note(`sound ${effect}`)
    }
    const pulse = (pattern: HapticPattern) => {
      services.haptics.pulse(pattern)
      note(`haptic ${pattern}`)
    }
    const pace = () => paceFor(services.prefersReducedMotion())

    /** The next move the hand shows, if the level teaches one now. */
    const hintFor = (game: Play): Direction | undefined => {
      const hint = hints[game.number]
      const made = game.tips.length
      if (!hint || game.finished || playback || made >= hint.moves || game.attempt.moves !== made) return undefined
      const solution = game.delivered.solution
      return game.tips.every((tip, index) => tip.direction === solution[index]) ? solution[made] : undefined
    }
    const waitingForPlayer = () => current !== undefined && !current.finished && !running && !playback
    const hintPending = () => !hintShown && current !== undefined && hintFor(current) !== undefined
    const swirling = () =>
      current !== undefined && current.attempt.board.traps.size > 0 && !services.prefersReducedMotion()
    const wantsFrames = () =>
      running !== undefined || playback !== undefined || effects.length > 0 || swirling() || hintPending()

    const schedule = () => {
      if (frame === undefined && !paused && wantsFrames()) frame = requestAnimationFrame(tick)
    }
    const stopLoop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      frame = undefined
      lastFrameTime = undefined
    }

    /** The player acted (or a new attempt began): the hand hides and the wait starts again. */
    const resetWait = () => {
      waited = 0
      hintShown = false
      hud.hideHint()
    }

    const showHud = (game: Play) =>
      hud.show({
        level: game.number,
        levelCount: levels.length,
        moves: game.attempt.moves,
        stars: stars(game.attempt.moves, game.delivered.metrics.solutionLength),
        goal: game.attempt.board.colors.map((color) => ({ color, sunk: game.sunk.has(color) })),
        threeStars: game.delivered.metrics.solutionLength,
        canUndo: !game.finished && canUndo(game.attempt),
      })
    /** The marbles that are off the body in `state` and not lost: those that sank. */
    const sunkIn = (game: Play) =>
      new Set(game.attempt.board.colors.filter((color) => game.attempt.state.marbles[color] === undefined))

    /** Moves `entry` on by `delta` ms, shows it and answers the cues it passed. */
    const advance = (entry: Running, delta: number) => {
      entry.elapsed = Math.min(entry.elapsed + delta, entry.motion.duration)
      entry.motion.show(entry.elapsed)
      const { cues } = entry.motion
      while (entry.fired < cues.length && cues[entry.fired].at <= entry.elapsed) entry.cue(cues[entry.fired++].cue)
    }

    const animate = (motion: Motion, handlers: Partial<Pick<Running, 'cue' | 'done'>> = {}) => {
      running = { motion, elapsed: 0, fired: 0, cue: handlers.cue ?? answer, done: handlers.done ?? (() => {}) }
      advance(running, 0)
      scene.render()
      schedule()
    }

    /** Rings of light of filled holes, which Undo stops when it brings their marble back. */
    const holeLights = new WeakSet<Motion>()

    const startEffect = (motion: Motion) => {
      const effect: Running = { motion, elapsed: 0, fired: 0, cue: answer, done: () => {} }
      effects.push(effect)
      advance(effect, 0)
      schedule()
    }

    /** Sound and vibration of BRIEF §8 at the moments of a motion. */
    function answer(cue: Cue) {
      if (cue.kind === 'blocked') sound('blocked')
      else if (cue.kind === 'collision') {
        sound('blocked')
        pulse('tap')
      } else if (cue.kind === 'sink') {
        if (current) {
          current.sunk.add(cue.color)
          showHud(current)
        }
        sound('star')
        pulse('success')
        const light = holeLightMotion(scene, cue.color)
        holeLights.add(light)
        startEffect(light)
      } else if (cue.kind === 'fall') {
        sound('blocked')
        pulse('failure')
      } else if (cue.kind === 'trapFlash') note('trapFlash')
    }

    const finish = (game: Play) => {
      game.finished = true
      queued = undefined
      showHud(game)
      services.gameplayStop()
      note('gameplayStop')
      if (outcomeOf(game.attempt.state) === 'lost') {
        services.reportOutcome({ kind: 'lost', level: game.number })
        playback?.reject(new Error('The solution playback lost the level'))
        playback = undefined
        return
      }
      sound('win')
      pulse('success')
      animate(winMotion(scene, game.attempt.state, pace()), {
        cue: () => {
          services.reportOutcome({
            kind: 'won',
            level: game.number,
            stars: stars(game.attempt.moves, game.delivered.metrics.solutionLength),
            score: game.attempt.moves,
          })
          playback?.resolve()
          playback = undefined
        },
      })
    }

    const startTip = (game: Play, direction: Direction) => {
      const before = game.attempt.state
      const result = play(game.attempt, direction)
      game.attempt = result.attempt
      game.tips.push(result.tip)
      resetWait()
      showHud(game)
      sound('move')
      pulse('tap')
      animate(tipMotion(scene, before, result.tip, pace()), {
        done: () => {
          if (outcomeOf(game.attempt.state) !== 'playing') finish(game)
        },
      })
    }

    /** The player's tip: now, after the running animation if it ends within 150 ms, or not at all. */
    const tip = (direction: Direction): boolean => {
      if (!current || current.finished || paused || playback) return false
      if (running) {
        if (queued !== undefined || running.motion.duration - running.elapsed > queueWindowMs) return false
        queued = direction
        return true
      }
      startTip(current, direction)
      return true
    }

    const undo = () => {
      const game = current
      if (!game || game.finished || paused || playback || running || !canUndo(game.attempt)) return
      const after = game.attempt.state
      game.attempt = undoAttempt(game.attempt)
      game.sunk = sunkIn(game)
      const last = game.tips.pop()!
      effects = effects.filter((effect) => !holeLights.has(effect.motion))
      for (const roll of last.rolls) if (roll.end === 'sunk') scene.setHoleLight(roll.color, 1)
      resetWait()
      showHud(game)
      sound('move')
      animate(undoMotion(scene, after, last, game.attempt.state))
    }

    /** The player's Restart: the start state with the move counter at 0, ignored during an animation. */
    const restartByPlayer = () => {
      const game = current
      if (!game || game.finished || paused || playback) return
      // Restart during an animation is ignored, but it still drops the tip waiting for it: the player chose otherwise.
      queued = undefined
      if (running) return
      game.attempt = restartAttempt(game.attempt)
      game.sunk = new Set()
      game.tips = []
      effects = []
      resetWait()
      showState(scene, game.attempt.state, game.attempt.board.colors)
      showHud(game)
      scene.render()
      schedule()
    }

    function tick(time: number) {
      frame = undefined
      const frameMs = lastFrameTime === undefined ? 0 : time - lastFrameTime
      const delta = Math.min(frameMs, longestFrameMs)
      lastFrameTime = time
      clock += delta
      let changed = effects.length > 0
      if (running) {
        const active = running
        advance(active, delta)
        changed = true
        if (active.elapsed === active.motion.duration) {
          running = undefined
          active.done()
          // The tip asked for in the last 150 ms of any animation (a tip, Undo, the start of a level) plays now (§4).
          const waiting = queued
          queued = undefined
          if (waiting && !running && current && !current.finished) startTip(current, waiting)
        }
      } else if (playback && current) {
        // The pause between moves is no animation: a slow device waits it in real time instead of stretching it.
        playback.wait -= frameMs
        if (playback.wait <= 0) {
          playback.wait = playbackPauseMs
          const next = playback.remaining.shift()
          if (next) startTip(current, next)
        }
      }
      for (const effect of effects) advance(effect, delta)
      effects = effects.filter((effect) => effect.elapsed < effect.motion.duration)
      if (swirling()) {
        scene.setVortex((-2 * Math.PI * clock) / vortexTurnMs)
        changed = true
      }
      if (waitingForPlayer()) waited += delta
      const hint = current && hintPending() ? hintFor(current) : undefined
      if (current && hint && waited >= hints[current.number].idleMs) {
        hintShown = true
        hud.showHint(hint, hints[current.number].pulseArrow)
      }
      if (changed) scene.render()
      if (wantsFrames()) schedule()
      else lastFrameTime = undefined
    }

    const cancelPlayback = () => {
      playback?.reject(new Error('The solution playback was interrupted'))
      playback = undefined
    }

    /** Opens level `number`; it waits for the player once the body appeared. */
    const begin = (number: number) => {
      const delivered = levels[number - 1]
      if (!delivered) throw new RangeError(`There is no level ${number}`)
      cancelPlayback()
      stopLoop()
      running = undefined
      effects = []
      queued = undefined
      const game: Play = {
        number,
        delivered,
        attempt: startAttempt(delivered.level),
        tips: [],
        finished: false,
        sunk: new Set(),
      }
      current = game
      scene.build(game.attempt.board)
      showState(scene, game.attempt.state, game.attempt.board.colors)
      showHud(game)
      resetWait()
      animate(introMotion(scene), {
        done: () => {
          services.gameplayStart()
          note('gameplayStart')
          if (number === trapLevel) startEffect(trapFlashMotion(scene))
        },
      })
    }

    const tipByArrow = (direction: Direction) => {
      const taken = tip(direction)
      if (taken) sound('tap')
      return taken
    }
    const hud = createHud(services.text, { tip: tipByArrow, undo, restart: restartByPlayer })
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
        waitedMs: () => waited,
        feedback: () => [...feedback],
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
