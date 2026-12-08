// The scene behind the title screen (docs/specs/game-contract/spec.md R7, BRIEF §10): the glass cube of the last
// prototype level plays its solution in a loop beside the title, one tip every 1.6 s, and starts again after the win.
// With reduced motion it shows the start of the level and draws nothing more.

import type { GameServices, TitleScene } from '../game/contract.ts'
import { play, startAttempt } from './logic/attempt.ts'
import type { Attempt } from './logic/attempt.ts'
import { levels } from './levels/index.ts'
import { introMotion, paceFor, showState, tipMotion } from './render/motion.ts'
import type { Motion } from './render/motion.ts'
import { createScene } from './render/scene.ts'
import type { BodyLayout } from './render/scene.ts'

const tipEveryMs = 1600
/** The pause after the win before the cube appears again from the start. */
const restartAfterMs = 1200
const longestFrameMs = 50
const vortexTurnMs = 4000
/** The title's column (shell: `.title-sheet`, at most 560 px wide) stays clear of the cube. */
const titleColumn = 560
/** Approximate height of the title's name and buttons on a portrait screen; the cube goes above them. */
const titleBlock = 400
/** Below this radius the cube would be a speck: the scene then draws nothing. */
const smallestRadius = 40

/**
 * Landscape: in the middle of the free space left of the title's column. Portrait: above the title. The radius is
 * that of the body's circumscribed sphere; the stand below it takes about another half of it.
 */
function besideTitle(width: number, height: number): BodyLayout {
  if (width >= height) {
    const free = (width - Math.min(width, titleColumn)) / 2
    return { orientation: 'landscape', centreX: free / 2, centreY: height * 0.46, radius: Math.min(free * 0.4, height * 0.28) }
  }
  const free = (height - titleBlock) / 2
  return { orientation: 'portrait', centreX: width / 2, centreY: free * 0.45, radius: Math.min(width * 0.3, free * 0.34) }
}

export function createTitleScene(host: HTMLElement, services: Pick<GameServices<null>, 'prefersReducedMotion'>): TitleScene {
  const scene = createScene()
  scene.canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%'
  host.append(scene.canvas)

  const delivered = levels[levels.length - 1]
  let attempt: Attempt = startAttempt(delivered.level)
  let step = 0
  let motion: Motion | undefined
  let elapsed = 0
  /** Time until the next tip (or the restart after the win). */
  let wait = tipEveryMs
  let clock = 0
  let frame: number | undefined
  let lastFrameTime: number | undefined
  let visible = true
  /** The title screen shows: between `resume` and `pause`. */
  let shown = false

  const startOver = () => {
    attempt = startAttempt(delivered.level)
    step = 0
    showState(scene, attempt.state, attempt.board.colors)
  }
  scene.build(attempt.board)
  startOver()

  const run = (next: Motion) => {
    motion = next
    elapsed = 0
    next.show(0)
  }

  function tick(time: number) {
    const delta = lastFrameTime === undefined ? 0 : Math.min(time - lastFrameTime, longestFrameMs)
    lastFrameTime = time
    clock += delta
    if (motion) {
      elapsed = Math.min(elapsed + delta, motion.duration)
      motion.show(elapsed)
      if (elapsed === motion.duration) motion = undefined
    }
    wait -= delta
    if (wait <= 0) {
      const solution = delivered.solution
      if (step < solution.length) {
        const before = attempt.state
        const result = play(attempt, solution[step++])
        attempt = result.attempt
        run(tipMotion(scene, before, result.tip, paceFor(false)))
        wait = step < solution.length ? tipEveryMs : tipEveryMs + restartAfterMs
      } else {
        startOver()
        run(introMotion(scene))
        wait = tipEveryMs
      }
    }
    scene.setVortex((-2 * Math.PI * clock) / vortexTurnMs)
    scene.render()
    frame = requestAnimationFrame(tick)
  }

  const stop = () => {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    lastFrameTime = undefined
  }
  /** Runs frames while the title shows, the cube is big enough and motion is welcome. */
  const animate = () => {
    if (shown && visible && !services.prefersReducedMotion()) {
      if (frame === undefined) frame = requestAnimationFrame(tick)
    } else stop()
  }

  return {
    resize(viewport) {
      const layout = scene.resize(viewport, besideTitle)
      visible = layout.radius >= smallestRadius
      scene.canvas.hidden = !visible
      scene.render()
      animate()
    },
    resume() {
      shown = true
      if (services.prefersReducedMotion()) {
        motion = undefined
        startOver()
        scene.render()
      }
      animate()
    },
    pause() {
      shown = false
      stop()
    },
  }
}
