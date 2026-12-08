// Identity of the game built from this template. A new game changes these values first; vite.config.ts reads them
// too, so keep this file free of browser and Vite APIs.

export const gameConfig = {
  /** Prefix of every storage key (`<id>.profile`). Never change it after release: saved progress would be lost. */
  id: 'marble-turn',
  /** The game's name, the same in every language. */
  name: 'Marble Turn',
  /** Supported languages; the first one is the fallback when the browser asks for none of them. */
  languages: ['en', 'cs'],
  /** Levels per world on the level select screen. */
  levelsPerWorld: 20,
  /** Path the GitHub Pages build is served from: `/<repository name>/`. */
  pagesBase: '/marble-turn/',
} as const

export type Language = (typeof gameConfig.languages)[number]
