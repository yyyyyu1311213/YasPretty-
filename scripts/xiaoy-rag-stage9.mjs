// Re-run the existing stage nine acceptance tests without changing frozen cases.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const out = process.env.YAS_RAG_OUTPUT_DIR || '.qa/stage9-'+Date.now()
mkdirSync(out,{recursive:true})
const result = spawnSync(process.execPath,['--require','./scripts/xiaoy-rag-isolate.cjs','node_modules/vitest/vitest.mjs','run',
  '--maxWorkers=4','--reporter=default','--reporter=json','--outputFile.json='+out+'/stage9.json',
  'src/features/memory','src/features/visual-analysis/captureQuality.test.js','src/features/visual-analysis/mediaPipeReconstruction.test.js',
  'src/features/assistant/hooks/useAssistant.test.js','server/services/assistant/assistant.test.js',
  'server/services/assistant/skin-guidance.test.js','server/services/assistant/visual-analysis-context.test.js'],
{stdio:'inherit'})
process.exitCode=result.status ?? 1
