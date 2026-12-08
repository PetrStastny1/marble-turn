// The campaigns the `levels:*` scripts build and check. A new game adds its own entry here. The registry and the
// tools import only rules and level data, never `src/<game>/index.ts`: the tools run in plain Node, where a game's
// rendering (Three.js, models, `?url` assets) cannot load.

import type { CampaignSettings } from './campaign.ts'

export interface RegisteredCampaign {
  settings: CampaignSettings<unknown, unknown, unknown>
  /** Delivered levels, the same count the game reports as `GameDefinition.levelCount`. */
  levelCount: number
}

// Phase P delivers the six fixed prototype levels, written by `npm run levels:prototype` and verified by
// tools/marble/levels.test.ts; the generated campaign joins this list in phase F (docs/game/BRIEF.md §5.3).
export const campaigns: readonly RegisteredCampaign[] = []
