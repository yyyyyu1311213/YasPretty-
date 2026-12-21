// Only preload for the local audit commands. Do not use in production.
const fs = require('node:fs')
const { basename } = require('node:path')
const { syncBuiltinESMExports } = require('node:module')
const hidden = file => /^(?:\.env(?:\..*)?|key\.txt)$/i.test(basename(String(file)))
function intercept(target, method, isAsync = false) {
  const original = target[method]
  target[method] = function (file, options, ...args) {
    if (!hidden(file)) return original.call(this, file, options, ...args)
    const empty = typeof options === 'string' || options?.encoding ? '' : Buffer.alloc(0)
    if (method === 'readFileSync') return empty
    if (isAsync) return Promise.resolve(empty)
    queueMicrotask(() => (args.at(-1) || options)(null, empty))
  }
}
intercept(fs, 'readFileSync')
intercept(fs, 'readFile')
intercept(fs.promises, 'readFile', true)
syncBuiltinESMExports()
require('dotenv').config = () => ({ parsed: {} })
delete process.env.ZHIPU_API_KEY
