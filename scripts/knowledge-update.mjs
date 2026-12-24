import fs from 'node:fs'
import path from 'node:path'
import { createUpdates } from '../server/knowledge/updates.cjs'

const [command,...params] = process.argv.slice(2)
const args = {}
let execute=false,dir
try {
  for(let i=0;i<params.length;i++) {
    const key=params[i]
    if (key==='--execute') { execute=true; continue }
    if (key==='--human') { args.human=true; continue }
    const value=params[++i]
    if (!value) throw Error('MISSING_VALUE')
    if (key==='--sandbox') {
      if (!/^[a-z0-9-]+$/.test(value)) throw Error('INVALID_SANDBOX')
      dir=path.resolve('.qa','knowledge-'+value)
    } else if (['--input','--observation'].includes(key)) {
      if (!value.endsWith('.json') || fs.statSync(value).size>16384) throw Error('INVALID_FILE')
      args[key.slice(2)]=JSON.parse(fs.readFileSync(value,'utf8'))
    } else if (/^--(id|hash|reason|reviewer|release|url)$/.test(key)) args[key.slice(2)]=value
    else throw Error('INVALID_ARGUMENT')
  }
  const result=createUpdates({dir})(command,args,execute)
  console.log(JSON.stringify({dryRun:!execute,sandbox:!!dir,result},null,2))
} catch(error) {
  console.error(/^[A-Z_]+$/.test(error.message) ? error.message : 'UPDATE_INVALID')
  process.exitCode=1
}
