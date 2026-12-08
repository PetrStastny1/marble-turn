// The scene behind the title screen (docs/specs/game-contract/spec.md R7, BRIEF §10): the glass cube of the last
// prototype level plays its solution in a loop above the title's name, one tip every 1.6 s, and starts again after the win.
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
/** Below this radius the cube would be a speck: the scene then draws nothing. */
const smallestRadius = 40

/**
 * Where the shell's title puts the game's name (`.title-sheet`, centred in the screen): its centre lies this far above
 * the screen's middle, and its text is this tall. Short landscape screens (height up to 520 px) use a smaller title.
 */
const titleName = { regular: { above: 58, height: 60 }, short: { above: 33, height: 48 } }
const topMargin = 8
/**
 * In units of the radius of the body's circumscribed sphere, as drawn: how far below the centre the marbles on the
 * floor end (the name starts there), and how far the stand reaches.
 */
const floorBelow = 0.95

/**
 * Big and on the title's axis, right above the game's name: the cube fills the space from the top of the screen down
 * to the name, and its stand lies behind the name.
 */
function aboveName(width: number, height: number): BodyLayout {
  const orientation = width >= height ? 'landscape' : 'portrait'
  const name = orientation === 'landscape' && height <= 520 ? titleName.short : titleName.regular
  const nameTop = height / 2 - name.above - name.height / 2
  const radius = Math.min((nameTop - topMargin) / (1 + floorBelow), width * 0.45)
  return { orientation, centreX: width / 2, centreY: nameTop - floorBelow * radius, radius }
}

/** Development builds only: what the e2e tests read from the title scene (described in AGENTS.md). */
export interface MarbleTitleTestHook {
  /** Tips the scene has started since it was created; it counts on across restarts of the solution. */
  tips(): number
  /** Animation frames the scene has run since it was created. */
  frames(): number
}

declare global {
  interface Window {
    /** Set once the title scene exists, in development builds only. The template never destroys the scene. */
    __marbleTitleTest?: MarbleTitleTestHook
  }
}

export function createTitleScene(host: HTMLElement, services: Pick<GameServices<null>, 'prefersReducedMotion'>): TitleScene {
  const scene = createScene()
  scene.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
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
  let tips = 0
  let frames = 0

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
    frames++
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
        tips++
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

  if (import.meta.env.DEV) window.__marbleTitleTest = { tips: () => tips, frames: () => frames }

  return {
    resize(viewport) {
      const layout = scene.resize(viewport, aboveName)
      visible = layout.radius >= smallestRadius
      scene.canvas.style.display = visible ? 'block' : 'none'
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
