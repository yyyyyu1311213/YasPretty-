import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const destination = path.join(root, 'public/models/mediapipe')
const taskUrl = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
const meshUrl = 'https://raw.githubusercontent.com/google-ai-edge/mediapipe/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj'
await fs.mkdir(path.join(destination, 'wasm'), { recursive: true })
const taskPath = path.join(destination, 'face_landmarker.task')
const meshPath = path.join(destination, 'face_geometry_topology.json')
const taskInfo = await fs.stat(taskPath).catch(() => null)
if (!taskInfo || taskInfo.size < 1_000_000) {
  const task = await fetch(taskUrl)
  if (!task.ok) throw new Error(`MediaPipe task download failed: ${task.status}`)
  await fs.writeFile(taskPath, Buffer.from(await task.arrayBuffer()))
}
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm']) {
  await fs.copyFile(path.join(root, 'node_modules/@mediapipe/tasks-vision/wasm', file), path.join(destination, 'wasm', file))
}
let topology = await fs.readFile(meshPath, 'utf8').then(JSON.parse).catch(() => null)
const validTopology = (value) => Array.isArray(value?.triangles) && value.triangles.length >= 800
  && value.triangles.every((face) => Array.isArray(face) && face.length === 3 && face.every((index) => Number.isInteger(index) && index >= 0 && index < 468))
if (!validTopology(topology)) {
  const response = await fetch(meshUrl)
  if (!response.ok) throw new Error(`MediaPipe topology download failed: ${response.status}`)
  const triangles = (await response.text()).split(/\r?\n/).filter((line) => line.startsWith('f '))
    .map((line) => line.slice(2).trim().split(/\s+/).map((token) => Number(token.split('/')[0]) - 1))
  topology = { triangles }
  if (!validTopology(topology)) throw new Error('Invalid MediaPipe canonical topology.')
  await fs.writeFile(meshPath, JSON.stringify(topology))
}
await fs.writeFile(path.join(destination, 'SOURCE.txt'), `MediaPipe Face Landmarker task: ${taskUrl}\nCanonical face topology (Apache-2.0): ${meshUrl}\nJS package: @mediapipe/tasks-vision 0.10.17 (Apache-2.0)\n`)
console.log('MediaPipe task, WASM and mesh resources prepared under public/models/mediapipe.')
