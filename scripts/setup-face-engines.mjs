import { createHash, randomUUID } from 'node:crypto'
import { readFile, writeFile, rename, mkdir, rm, lstat } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Offline only. Pins identify the previously prepared development files, not a licence.
const root = fileURLToPath(new URL('../', import.meta.url))
const dir = resolve(root,'public/models/mediapipe')
export const pins = {
  'face_landmarker.task':'64184E229B263107BC2B804C6625DB1341FF2BB731874B0BCC2FE6544E0BC9FF',
  'face_geometry_topology.json':'D77741BCC160828854FC8381B73FE750728FA1E9A60CA079A5D574E089202CC6',
  'wasm/vision_wasm_internal.js':'33A4125F825B343D2D9773951A73692F40BEE368C9B591AF8FF652FD501AF90B',
  'wasm/vision_wasm_internal.wasm':'C88CF472DD5CAB0A3954B071E5F442102DED3701DCCCC987A7A02EE8F54AAE85',
  'wasm/vision_wasm_nosimd_internal.js':'4E8D07DCF8CBB55B343CD76B7FC30D4303220F049D5529D6412F6F93296726A8',
  'wasm/vision_wasm_nosimd_internal.wasm':'F840F69D7229F89DEDAED39C7AC7A52F0964A7CEC02D6CB1AC9EFF891DB86DC2',
}
export async function prepare(destination=dir) {
  const files = []
  for (const [name, hash] of Object.entries(pins)) {
    const source=resolve(name.startsWith('wasm/') ? resolve(root,'node_modules/@mediapipe/tasks-vision') : dir,name)
    const info=await lstat(source).catch(()=>null)
    if(!info?.isFile() || info.size>16000000) throw Error('缺少或无效的本机视觉资源 '+name+'，可改用默认无模型构建。')
    const bytes=await readFile(source)
    if(createHash('sha256').update(bytes).digest('hex').toUpperCase()!==hash)throw Error('视觉资源校验失败 '+name)
    if(resolve(destination,name)!==source)files.push([name,bytes])
  }
  for(const [name,bytes] of files){
    const target=resolve(destination,name)
    const tmp=target+'.'+randomUUID()+'.tmp'
    await mkdir(dirname(target),{recursive:true})
    try {
      await writeFile(tmp,bytes,{flag:'wx'})
      await rename(tmp,target)
    } finally { await rm(tmp,{force:true}) }
  }
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  await prepare()
  console.log('本机视觉资源已离线校验，仅供已获许可的环境使用。')
}
