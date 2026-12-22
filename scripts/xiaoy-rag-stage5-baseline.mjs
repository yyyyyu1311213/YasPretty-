// Evaluation only. Read pinned, tracked CJS code without a checkout or a second production path.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { compileFunction } from 'node:vm'
import { basename } from 'node:path'
const base = '26d478c6b0a972643615bf2df3053521d7f390e6'
const require = createRequire(new URL('../server/knowledge/beauty-knowledge.cjs', import.meta.url))
const modules = new Map()
const pinned = new Set(['beauty-knowledge.cjs','knowledge-query.cjs','knowledge-topics.cjs','knowledge-aliases.cjs'])
function load(name) {
  const file = basename(name)
  if (!pinned.has(file)) return require(name)
  if (!modules.has(file)) {
    const source = execFileSync('git', ['show', base + ':server/knowledge/' + file], { encoding: 'utf8' })
    const mod = { exports: {} }
    compileFunction(source, ['require','module'], { filename: base + '/' + file })(load, mod)
    modules.set(file, mod.exports)
  }
  return modules.get(file)
}
export const baseline = load('./beauty-knowledge.cjs')
export { base }
