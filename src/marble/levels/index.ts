// The delivered levels for the game. The level tools read levels.json themselves and never import this file.

import type { DeliveredLevel } from '../../../tools/levels/contract.ts'
import type { Direction } from '../logic/geometry.ts'
import type { Level } from '../logic/rules.ts'
import levelsFile from './levels.json' with { type: 'json' }

// tools/marble/levels.test.ts verifies this file in `npm test`, so it is trusted as it is.
export const levels = levelsFile as readonly DeliveredLevel<Level, Direction>[]
