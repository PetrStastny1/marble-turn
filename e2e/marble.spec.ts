// Marble Turn through the real page: swipes, keys, the on-screen arrows and buttons, the result windows of the
// template and saved progress. The game's dev hook `window.__marbleTest` (AGENTS.md) tells when an animation ended
// and what state the rules reached; the expected states come from the same rules.

import type { Page } from '@playwright/test'
import levels from '../src/marble/levels/levels.json' with { type: 'json' }
import { play, startAttempt } from '../src/marble/logic/attempt.ts'
import type { Direction } from '../src/marble/logic/geometry.ts'
import type { Level, State } from '../src/marble/logic/rules.ts'
import { expect, openShell, profile, profileKey, test } from './support/shell.ts'

const keys: Record<Direction, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
const arrowNames: Record<Direction, string> = { up: 'Tip up', down: 'Tip down', left: 'Tip left', right: 'Tip right' }

/** The state the rules reach after `moves` from the start of level `number`. */
function stateAfter(number: number, moves: readonly Direction[]): State {
  let attempt = startAttempt(levels[number - 1].level as Level)
  for (const direction of moves) attempt = play(attempt, direction).attempt
  return attempt.state
}

async function openLevel(page: Page, number: number) {
  await page.goto('/')
  await expect(page.locator('.game-host canvas')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined && window.__marbleTest !== undefined)).toBe(true)
  await page.evaluate((level) => window.__gameTestControl!.openLevel(level), number)
  await expect(page.locator('.marble-level')).toHaveText(`Level ${number}/${levels.length}`)
  // The body appears first (BRIEF §8, start of a level); before its last 150 ms a key is dropped.
  await idle(page)
}

function idle(page: Page) {
  return page.waitForFunction(() => window.__marbleTest!.idle())
}
const state = (page: Page) => page.evaluate(() => window.__marbleTest!.state())
const movesText = (page: Page) => page.locator('.marble-moves')

/** The middle of the body: halfway between the left and right arrows, clear of every button. */
async function bodyCentre(page: Page) {
  const left = await page.getByRole('button', { name: 'Tip left' }).boundingBox()
  const right = await page.getByRole('button', { name: 'Tip right' }).boundingBox()
  expect(left && right).toBeTruthy()
  return { x: (left!.x + right!.x + right!.width) / 2, y: left!.y + left!.height / 2 }
}

async function mouseSwipe(page: Page, dx: number, dy: number, { holdMs = 0, steps = 4, from }: SwipeOptions = {}) {
  const { x, y } = from ?? (await bodyCentre(page))
  await page.mouse.move(x, y)
  await page.mouse.down()
  if (holdMs > 0) await page.waitForTimeout(holdMs)
  await page.mouse.move(x + dx, y + dy, { steps })
  await page.mouse.up()
}

/**
 * A finger swipe. Chromium gets real touch input through the DevTools protocol; WebKit's Playwright driver has no
 * touch move, so there the same pointer events a finger produces (`pointerType: 'touch'`) are dispatched.
 */
async function touchSwipe(page: Page, browserName: string, dx: number, dy: number) {
  const { x, y } = await bodyCentre(page)
  const points = [0, 0.25, 0.5, 0.75, 1].map((share) => ({ x: x + dx * share, y: y + dy * share }))
  if (browserName === 'chromium') {
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] })
    for (const point of points.slice(1)) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    return
  }
  await page.locator('.marble-game').evaluate((area, path) => {
    const event = (type: string, { x, y }: { x: number; y: number }) =>
      new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y })
    area.dispatchEvent(event('pointerdown', path[0]))
    for (const point of path.slice(1)) area.dispatchEvent(event('pointermove', point))
    area.dispatchEvent(event('pointerup', path[path.length - 1]))
  }, points)
}

interface SwipeOptions {
  /** Time between pressing and moving. */
  holdMs?: number
  steps?: number
  from?: { x: number; y: number }
}

const completed = (page: Page) => page.getByRole('dialog', { name: 'Level complete' })
/**
 * The result window opens about 1.5 s of the game's clock after the last tip (sinking, the win until the report, the
 * shell's 600 ms). Animations slow down rather than skip on frames over 50 ms, so on a loaded machine that takes longer
 * in real time than the default 5 s of `expect`.
 */
const resultWait = { timeout: 15_000 }

test('the cube is drawn with WebGL within the draw call budget', async ({ page }) => {
  await openLevel(page, 6)
  // Level 6 has the most objects: two marbles, two holes with their symbols, a trap and the most grooves.
  const calls = await page.evaluate(() => window.__marbleTest!.drawCalls())
  expect(calls).toBeGreaterThan(0)
  expect(calls).toBeLessThanOrEqual(30)
})

test('level 1 is won with a mouse swipe', async ({ page }) => {
  await openLevel(page, 1)
  await mouseSwipe(page, 0, 80)
  await expect(completed(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible(resultWait)
  await expect(completed(page).getByText('Score: 1')).toBeVisible(resultWait)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })

  test('level 1 is won with a finger swipe', async ({ page, browserName }) => {
    await openLevel(page, 1)
    await touchSwipe(page, browserName, 0, 80)
    await expect(completed(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible(resultWait)
  })
})

test('level 2 is won with the keyboard', async ({ page }) => {
  await openLevel(page, 2)
  for (const direction of levels[1].solution as Direction[]) {
    await idle(page)
    await page.keyboard.press(keys[direction])
  }
  await expect(completed(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible(resultWait)
})

test('level 3 is won with the arrows on the screen', async ({ page }) => {
  await openLevel(page, 3)
  for (const direction of levels[2].solution as Direction[]) {
    await idle(page)
    await page.getByRole('button', { name: arrowNames[direction] }).click()
  }
  await expect(completed(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible(resultWait)
})

/**
 * Swipes right by 60 px from `from`, each pressed, moved and released at once, all inside one task of the page, so
 * no frame of the game passes between them. With `inQueueWindow` they start in the first frame in which the running
 * animation has at most 120 ms left by the game's own clock, inside the 150 ms queue window.
 */
function swipesInPage(page: Page, count: number, from: { x: number; y: number }, inQueueWindow = false) {
  return page.locator('.marble-game').evaluate(
    (area, { count, from, inQueueWindow }) =>
      new Promise<void>((done) => {
        const swipe = () => {
          const event = (type: string, x: number) =>
            new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: from.y })
          area.dispatchEvent(event('pointerdown', from.x))
          area.dispatchEvent(event('pointermove', from.x + 60))
          area.dispatchEvent(event('pointerup', from.x + 60))
        }
        const all = () => {
          for (let index = 0; index < count; index++) swipe()
          done()
        }
        if (!inQueueWindow) return all()
        const wait = () => {
          const left = window.__marbleTest!.remainingMs()
          if (left > 0 && left <= 120) all()
          else requestAnimationFrame(wait)
        }
        requestAnimationFrame(wait)
      }),
    { count, from, inQueueWindow },
  )
}

async function movesMade(page: Page) {
  await idle(page)
  return Number(/Moves: (\d+)/.exec((await movesText(page).textContent()) ?? '')?.[1])
}

test('three quick swipes make at most two tips: during the animation they are dropped', async ({ page }) => {
  await openLevel(page, 2)
  await swipesInPage(page, 3, await bodyCentre(page))
  expect(await movesMade(page)).toBe(1)
  expect(await state(page)).toEqual(stateAfter(2, ['right']))
})

test('three quick swipes make at most two tips: in the queue window one waits, the next is dropped', async ({ page }) => {
  await openLevel(page, 2)
  const from = await bodyCentre(page)
  await swipesInPage(page, 1, from)
  await swipesInPage(page, 2, from, true)
  expect(await movesMade(page)).toBe(2)
  expect(await state(page)).toEqual(stateAfter(2, ['right', 'right']))
})

test('a tip asked for in the last 150 ms of an animation plays right after it', async ({ page }) => {
  await openLevel(page, 2)
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
        press('ArrowRight')
        // The second key goes in once the game's own clock leaves at most 120 ms of the first tip.
        const wait = () => {
          const left = window.__marbleTest!.remainingMs()
          if (left > 0 && left <= 120) {
            press('ArrowLeft')
            done()
          } else requestAnimationFrame(wait)
        }
        requestAnimationFrame(wait)
      }),
  )
  await expect(completed(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible(resultWait)
})

test('a swipe tips only from 24 px within 700 ms', async ({ page }) => {
  await openLevel(page, 2)
  await mouseSwipe(page, 23, 0)
  await expect(movesText(page)).toHaveText('Moves: 0 · ★★★ 2')
  await mouseSwipe(page, 24, 0, { holdMs: 750 })
  await expect(movesText(page)).toHaveText('Moves: 0 · ★★★ 2')
  await mouseSwipe(page, 24, 0)
  await expect(movesText(page)).toHaveText('Moves: 1 · ★★★ 2')
  await idle(page)
  expect(await state(page)).toEqual(stateAfter(2, ['right']))
})

test('Undo returns the tip but keeps the count, Restart clears it, and the win counts every move for the stars', async ({ page }) => {
  await openLevel(page, 2)
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(movesText(page)).toHaveText('Moves: 0 · ★★★ 2')
  await expect(undo).toBeDisabled()

  await page.keyboard.press('ArrowRight')
  await idle(page)
  expect(await state(page)).toEqual(stateAfter(2, ['right']))
  await undo.click()
  await idle(page)
  expect(await state(page)).toEqual(stateAfter(2, []))
  await expect(movesText(page)).toHaveText('Moves: 1 · ★★★ 2')
  await expect(undo).toBeDisabled()

  await page.keyboard.press('ArrowLeft')
  await idle(page)
  await page.keyboard.press('KeyZ')
  await idle(page)
  await expect(movesText(page)).toHaveText('Moves: 2 · ★★★ 2')
  await page.getByRole('button', { name: 'Restart' }).click()
  await expect(movesText(page)).toHaveText('Moves: 0 · ★★★ 2')
  expect(await state(page)).toEqual(stateAfter(2, []))

  // 3 moves for a 2-move level: 2 stars (BRIEF §7: up to 2 + max(2, 1) moves).
  await page.keyboard.press('ArrowUp')
  await idle(page)
  await page.keyboard.press('KeyR')
  await expect(movesText(page)).toHaveText('Moves: 0 · ★★★ 2')
  await page.keyboard.press('ArrowLeft')
  await idle(page)
  await page.keyboard.press('Backspace')
  await idle(page)
  await page.keyboard.press('ArrowRight')
  await idle(page)
  // The winning tip: the win animation runs until the result window pauses the game.
  await page.keyboard.press('ArrowLeft')
  await expect(completed(page).getByRole('img', { name: 'Stars: 2' })).toBeVisible(resultWait)
  await expect(completed(page).getByText('Score: 3')).toBeVisible(resultWait)
})

test('a marble in a trap loses the level, and Retry starts it again', async ({ page }) => {
  expect(stateAfter(3, ['down', 'up']).lost).toBe(true)
  await openLevel(page, 3)
  await page.keyboard.press('ArrowDown')
  await idle(page)
  await page.keyboard.press('ArrowUp')
  const lost = page.getByRole('dialog', { name: 'Marble lost' })
  await expect(lost).toBeVisible(resultWait)
  await lost.getByRole('button', { name: 'Retry' }).click()
  await expect(lost).toBeHidden()
  await expect(movesText(page)).toHaveText('Moves: 0 · ★★★ 4')
  expect(await state(page)).toEqual(stateAfter(3, []))
  await idle(page)
  await page.keyboard.press('ArrowDown')
  await expect(movesText(page)).toHaveText('Moves: 1 · ★★★ 4')
})

test('no tip, Undo or Restart is taken after the level is won', async ({ page }) => {
  await openLevel(page, 1)
  await page.keyboard.press('ArrowDown')
  await page.waitForFunction(() => window.__marbleTest!.feedback().includes('gameplayStop'))
  for (const key of ['ArrowLeft', 'KeyZ', 'KeyR']) await page.keyboard.press(key)
  await expect(movesText(page)).toHaveText('Moves: 1 · ★★★ 1')
  await expect(completed(page)).toBeVisible(resultWait)
})

test('the solution of level 6 plays itself to the win, and the result leads to the level select', async ({ page }) => {
  // Nine tips with their feel run about 8 s on the game's clock. Software WebGL on CI (WebKit on Linux) draws slower
  // than 50 ms a frame, and animations then slow down rather than skip (index.ts, longestFrameMs): more time, same check.
  test.slow()
  const stored = JSON.stringify(profile({ unlockedLevel: 6 }))
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [profileKey, stored])
  await page.goto('/')
  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined)).toBe(true)
  await page.evaluate(() => window.__gameTestControl!.openLevel(6))
  await page.evaluate(() => window.__gameTestControl!.playSolution())
  await expect(completed(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible(resultWait)
  await expect(completed(page).getByRole('button', { name: 'Next level' })).toHaveCount(0)
  await completed(page).getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('region', { name: 'Select a level' })).toBeVisible()
})

test('progress stays after reloading: level 1 keeps its stars and level 2 is open', async ({ page }) => {
  await openLevel(page, 1)
  await page.keyboard.press('ArrowDown')
  await expect(completed(page)).toBeVisible(resultWait)
  await page.reload()
  await page.getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('button', { name: 'Level 1, stars: 3' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level 2', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Level 3, locked' })).toBeVisible()
})

test('the arrows stand around the body, clear of the HUD, at the smallest supported size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 })
  await openLevel(page, 1)
  const host = (await page.locator('.game-host').boundingBox())!
  const boxes = await Promise.all(
    [...Object.values(arrowNames), 'Undo', 'Restart'].map(async (name) => (await page.getByRole('button', { name }).boundingBox())!),
  )
  for (const box of boxes) {
    expect(box.x).toBeGreaterThanOrEqual(host.x)
    expect(box.y).toBeGreaterThanOrEqual(host.y)
    expect(box.x + box.width).toBeLessThanOrEqual(host.x + host.width)
    expect(box.y + box.height).toBeLessThanOrEqual(host.y + host.height)
  }
  const [up, down, left, right] = boxes
  expect(up.width).toBe(56)
  // Opposite arrows are equally far from the body's centre.
  expect(Math.abs(up.y + down.y + down.height - (left.y + left.height / 2) * 2)).toBeLessThan(1)
  expect(Math.abs(left.x + right.x + right.width - (up.x + up.width / 2) * 2)).toBeLessThan(1)
  const status = (await page.locator('.marble-status').boundingBox())!
  expect(status.y + status.height).toBeLessThanOrEqual(up.y)
})

/**
 * Watches the hand frame by frame until it shows. Every sample pairs its visibility with how long the level had waited
 * for the player by the game's own clock, so the check holds however fast the machine runs.
 */
function hintShows(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ longestHiddenWait: number; shownAfter: number; direction: string | undefined }>((resolve) => {
        let longestHiddenWait = -1
        const sample = () => {
          const hand = document.querySelector<HTMLElement>('.marble-hand')!
          const waited = window.__marbleTest!.waitedMs()
          if (hand.hidden) {
            longestHiddenWait = Math.max(longestHiddenWait, waited)
            requestAnimationFrame(sample)
          } else resolve({ longestHiddenWait, shownAfter: waited, direction: hand.dataset.direction })
        }
        requestAnimationFrame(sample)
      }),
  )
}

const feedback = (page: Page) => page.evaluate(() => window.__marbleTest!.feedback())
const hand = (page: Page) => page.locator('.marble-hand')

test.describe('teaching without text (BRIEF §6)', () => {
  test('level 1: after 1.5 s without input the hand and the pulsing down arrow show, the first tip hides them', async ({ page }) => {
    await openLevel(page, 1)
    await expect(hand(page)).toBeHidden()
    const hint = await hintShows(page)
    expect(hint.longestHiddenWait).toBeGreaterThan(1400)
    expect(hint.longestHiddenWait).toBeLessThan(1500)
    expect(hint.shownAfter).toBeGreaterThanOrEqual(1500)
    expect(hint.direction).toBe('down')
    const down = page.getByRole('button', { name: 'Tip down' })
    await expect(down).toHaveClass(/is-hinted/)
    await page.keyboard.press('ArrowDown')
    await expect(hand(page)).toBeHidden()
    await expect(down).not.toHaveClass(/is-hinted/)
  })

  test('level 2: the hand shows right after 4 s without input, then left after the first tip', async ({ page }) => {
    await openLevel(page, 2)
    const first = await hintShows(page)
    expect(first.longestHiddenWait).toBeGreaterThan(3900)
    expect(first.longestHiddenWait).toBeLessThan(4000)
    expect(first.shownAfter).toBeGreaterThanOrEqual(4000)
    expect(first.direction).toBe('right')
    await expect(page.locator('.marble-arrow.is-hinted')).toHaveCount(0)
    await page.keyboard.press('ArrowRight')
    await expect(hand(page)).toBeHidden()
    await idle(page)
    const second = await hintShows(page)
    expect(second.longestHiddenWait).toBeGreaterThan(3900)
    expect(second.shownAfter).toBeGreaterThanOrEqual(4000)
    expect(second.direction).toBe('left')
  })

  test('level 3: the trap flashes twice once the level starts, and no hand shows', async ({ page }) => {
    await openLevel(page, 3)
    await expect.poll(async () => (await feedback(page)).filter((entry) => entry === 'trapFlash').length).toBe(2)
    const entries = await feedback(page)
    expect(entries.indexOf('gameplayStart')).toBeLessThan(entries.indexOf('trapFlash'))
    await expect(hand(page)).toBeHidden()
  })
})

test.describe('sound and vibration only through the template (BRIEF §8)', () => {
  test('a tip by arrow, sinking and the win', async ({ page }) => {
    await openLevel(page, 2)
    const start = (await feedback(page)).length
    await page.getByRole('button', { name: 'Tip right' }).click()
    await idle(page)
    await page.keyboard.press('ArrowLeft')
    await expect(completed(page)).toBeVisible(resultWait)
    expect((await feedback(page)).slice(start)).toEqual([
      'sound move',
      'haptic tap',
      'sound tap',
      'sound move',
      'haptic tap',
      'sound star',
      'haptic success',
      'gameplayStop',
      'sound win',
      'haptic success',
    ])
  })

  test('a fall into a trap', async ({ page }) => {
    await openLevel(page, 3)
    await page.keyboard.press('ArrowDown')
    await idle(page)
    const start = (await feedback(page)).length
    await page.keyboard.press('ArrowUp')
    await expect(page.getByRole('dialog', { name: 'Marble lost' })).toBeVisible(resultWait)
    expect((await feedback(page)).slice(start)).toEqual(['sound move', 'haptic tap', 'sound blocked', 'haptic failure', 'gameplayStop'])
  })

  test('an arrow during an animation plays nothing', async ({ page }) => {
    await openLevel(page, 2)
    // Both in one task of the page: no frame passes, so the tip's whole animation lies ahead of the click.
    const heard = await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }))
      const start = window.__marbleTest!.feedback().length
      document.querySelector<HTMLButtonElement>('.marble-arrow[data-direction="up"]')!.click()
      return window.__marbleTest!.feedback().slice(start)
    })
    expect(heard).toEqual([])
    await idle(page)
    expect(await state(page)).toEqual(stateAfter(2, ['right']))
  })
})

test('gameplay starts for the portal only after the body appeared', async ({ page }) => {
  await openShell(page, { platform: { ads: false } })
  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined && window.__marbleTest !== undefined)).toBe(true)
  const start = await page.evaluate(async () => {
    const from = window.__platformLog!.length
    await window.__gameTestControl!.openLevel(2)
    return { from, remaining: window.__marbleTest!.remainingMs(), log: window.__platformLog!.slice(from) }
  })
  // No frame has run yet: the whole appearance is ahead and gameplay has not started.
  expect(start.remaining).toBe(300)
  expect(start.log).not.toContain('gameplayStart')
  const atStart = await page.evaluate(
    (from) =>
      new Promise<number>((resolve) => {
        const sample = () => {
          if (window.__platformLog!.slice(from).includes('gameplayStart')) resolve(window.__marbleTest!.remainingMs())
          else requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      }),
    start.from,
  )
  expect(atStart).toBe(0)
})

test.describe('goal and progress in the HUD (BRIEF §9.4)', () => {
  const hudStars = (page: Page, stars: number) => page.locator('.marble-hud').getByRole('img', { name: `Stars: ${stars}` })
  const goal = (page: Page, sunk: number, total: number) =>
    page.getByRole('img', { name: `Marbles in their holes: ${sunk} of ${total}` })

  test('the stars still earned fall with extra moves and come back with Restart', async ({ page }) => {
    await openLevel(page, 2)
    await expect(hudStars(page, 3)).toBeVisible()
    await expect(goal(page, 0, 1)).toBeVisible()
    // Undo keeps the count (BRIEF §7): 2 moves still earn 3 stars on a 2-move level, the third earns 2.
    for (const key of ['ArrowRight', 'Backspace', 'ArrowRight', 'Backspace', 'ArrowUp']) {
      await idle(page)
      await page.keyboard.press(key)
    }
    await idle(page)
    await expect(movesText(page)).toHaveText('Moves: 3 · ★★★ 2')
    await expect(hudStars(page, 2)).toBeVisible()
    await page.getByRole('button', { name: 'Restart' }).click()
    await expect(hudStars(page, 3)).toBeVisible()
  })

  test('every marble of the level shows in the goal in its colour and turns into a tick when it sinks', async ({ page }) => {
    // The nine tips of level 6 take about 8 s of the game's clock, more on a slow machine (see the playback test).
    test.slow()
    await openLevel(page, 6)
    await expect(goal(page, 0, 2)).toBeVisible()
    const chips = page.locator('.marble-goal .marble-chip')
    await expect(chips).toHaveCount(2)
    expect(await chips.evaluateAll((all) => all.map((chip) => `${(chip as SVGElement).dataset.color} ${(chip as SVGElement).dataset.sunk}`))).toEqual([
      'red false',
      'blue false',
    ])
    await page.evaluate(() => window.__gameTestControl!.playSolution())
    await expect(goal(page, 2, 2)).toHaveCount(1)
    await expect(page.locator('.marble-goal .marble-chip[data-sunk="true"]')).toHaveCount(2)
  })

  test('a marble counts as sunk only once the animation sank it, not when the tip starts', async ({ page }) => {
    await openLevel(page, 1)
    await page.keyboard.press('ArrowDown')
    const atStart = await page.evaluate(() => ({
      marbles: window.__marbleTest!.state()!.marbles,
      left: window.__marbleTest!.remainingMs(),
      goal: document.querySelector('.marble-goal')!.getAttribute('aria-label'),
    }))
    // The rules already took the marble off; the sinking (260 ms, BRIEF §8) is still ahead in the animation.
    expect(atStart.marbles).toEqual({})
    expect(atStart.left).toBeGreaterThan(260)
    expect(atStart.goal).toBe('Marbles in their holes: 0 of 1')
    await expect(goal(page, 1, 1)).toHaveCount(1, resultWait)
  })
})

test('the game\'s buttons are icon buttons with a name and at least a 48 px target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openLevel(page, 1)
  for (const name of ['Pause', 'Undo', 'Restart', ...Object.values(arrowNames)]) {
    const button = page.getByRole('button', { name })
    await expect(button.locator('svg')).toHaveCount(1)
    await expect(button).toHaveText('')
    const box = (await button.boundingBox())!
    expect(box.width, name).toBeGreaterThanOrEqual(48)
    expect(box.height, name).toBeGreaterThanOrEqual(48)
  }
})

test.describe('the title scene', () => {
  const returning = { today: '2026-12-01' as const, stored: profile({ results: { 1: { stars: 3, best: 1 } }, unlockedLevel: 2 }) }
  const titleScene = (page: Page) =>
    page.evaluate(() => window.__marbleTitleTest && { tips: window.__marbleTitleTest.tips(), frames: window.__marbleTitleTest.frames() })
  /** Lets the page run `count` animation frames, so a scene that still animates would count some. */
  const pageFrames = (page: Page, count: number) =>
    page.evaluate(
      (count) =>
        new Promise<void>((done) => {
          let left = count
          const next = () => (--left <= 0 ? done() : requestAnimationFrame(next))
          requestAnimationFrame(next)
        }),
      count,
    )

  test('the cube tips beside the title, and the scene stops once a level is played', async ({ page }) => {
    await openShell(page, returning)
    await expect(page.locator('.title-scene canvas')).toBeVisible()
    // One tip every 1.6 s of the scene's clock; frames over 50 ms slow it down on a slow machine, hence the wait.
    await expect.poll(async () => (await titleScene(page))?.tips ?? 0, { timeout: 20_000 }).toBeGreaterThanOrEqual(2)
    await page.getByRole('button', { name: 'Play' }).click()
    await expect(page.locator('.marble-level')).toHaveText(`Level 2/${levels.length}`)
    await expect(page.locator('.title-scene canvas')).toBeHidden()
    const paused = await titleScene(page)
    await pageFrames(page, 10)
    expect(await titleScene(page)).toEqual(paused)
  })

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })
    test('the cube stands still: no tip and no animation frame', async ({ page }) => {
      await openShell(page, returning)
      await expect(page.locator('.title-scene canvas')).toBeVisible()
      await expect.poll(() => titleScene(page)).toBeDefined()
      await pageFrames(page, 30)
      expect(await titleScene(page)).toEqual({ tips: 0, frames: 0 })
    })
  })
})

/**
 * In one task of the page: presses `first` (keys by `code`, anything else is the aria-label of a HUD button), then
 * waits until the game's own clock leaves at most 120 ms of the animation it started and presses `inWindow` in order.
 * `first` may be omitted when an animation already runs.
 */
function pressInQueueWindow(page: Page, first: string | undefined, inWindow: readonly string[]) {
  return page.evaluate(
    ({ first, inWindow }) =>
      new Promise<void>((done) => {
        const press = (name: string) => {
          if (/^(Key|Arrow)/.test(name)) window.dispatchEvent(new KeyboardEvent('keydown', { code: name, bubbles: true }))
          else document.querySelector<HTMLButtonElement>(`.marble-hud button[aria-label="${name}"]`)!.click()
        }
        if (first) press(first)
        const wait = () => {
          const left = window.__marbleTest!.remainingMs()
          if (left > 0 && left <= 120) {
            inWindow.forEach(press)
            done()
          } else requestAnimationFrame(wait)
        }
        requestAnimationFrame(wait)
      }),
    { first, inWindow },
  )
}

test.describe('the waiting tip (BRIEF §4)', () => {
  test('a tip asked for at the end of Undo plays right after it, and the next key makes exactly one tip', async ({ page }) => {
    await openLevel(page, 2)
    await page.keyboard.press('ArrowUp')
    await idle(page)
    await pressInQueueWindow(page, 'KeyZ', ['ArrowLeft'])
    await idle(page)
    expect(await state(page)).toEqual(stateAfter(2, ['left']))
    await expect(movesText(page)).toHaveText('Moves: 2 · ★★★ 2')
    await page.keyboard.press('ArrowRight')
    await idle(page)
    expect(await state(page)).toEqual(stateAfter(2, ['left', 'right']))
    await expect(movesText(page)).toHaveText('Moves: 3 · ★★★ 2')
  })

  test('a tip asked for at the end of the level start plays right after it', async ({ page }) => {
    await page.goto('/')
    await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined && window.__marbleTest !== undefined)).toBe(true)
    await page.evaluate(() => window.__gameTestControl!.openLevel(2))
    await pressInQueueWindow(page, undefined, ['ArrowRight'])
    await idle(page)
    expect(await state(page)).toEqual(stateAfter(2, ['right']))
    await expect(movesText(page)).toHaveText('Moves: 1 · ★★★ 2')
  })

  for (const restart of ['KeyR', 'Restart']) {
    test(`Restart (${restart === 'KeyR' ? 'key R' : 'HUD button'}) during an animation drops the waiting tip`, async ({ page }) => {
      await openLevel(page, 2)
      await pressInQueueWindow(page, 'ArrowRight', ['ArrowLeft', restart])
      await idle(page)
      expect(await state(page)).toEqual(stateAfter(2, ['right']))
      await expect(movesText(page)).toHaveText('Moves: 1 · ★★★ 2')
    })
  }
})
