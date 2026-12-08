// `npm run levels:prototype`: writes src/marble/levels/levels.json from docs/game/prototype-levels.json.

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildPrototypeLevels, deliveredFile } from './prototype.ts'

const levels = buildPrototypeLevels()
writeFileSync(deliveredFile, `${JSON.stringify(levels, null, 2)}\n`)
process.stdout.write(`marble-turn prototype: ${levels.length} levels -> ${fileURLToPath(deliveredFile)}\n`)
