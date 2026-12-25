import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'

import { checkCapture } from './captureQuality'

const MODEL = '/models/mediapipe/face_landmarker.task'
const WASM = '/models/mediapipe/wasm'
const TOPOLOGY = '/models/mediapipe/face_geometry_topology.json'
// Dlib-68 semantic ordering over MediaPipe's 468-point topology.
const DLIB68 = [234,93,132,58,172,136,150,149,152,378,379,365,397,288,361,323,454,
  70,63,105,66,107,336,296,334,293,300,168,6,197,195,98,97,2,326,327,
  33,160,158,133,153,144,362,385,387,263,373,380,
  61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
let landmarkerPromise
let topologyPromise

function getLandmarker() {
  landmarkerPromise ||= FilesetResolver.forVisionTasks(WASM).then((vision) => FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 2,
    outputFacialTransformationMatrixes: true,
  })).catch(() => {
    landmarkerPromise = undefined
    throw new Error('本地分析引擎未能加载，请重试或继续使用无照片方案。')
  })
  return landmarkerPromise
}

function getTopology() {
  topologyPromise ||= fetch(TOPOLOGY).then((response) => {
    if (!response.ok) throw new Error('MediaPipe 网格拓扑资源未准备好。')
    return response.json()
  }).catch(() => {
    topologyPromise = undefined
    throw new Error('本地面部资源加载失败，请重试。')
  })
  return topologyPromise
}

export async function reconstructMediaPipeFace(blob, signal) {
  if (signal?.aborted) throw new DOMException('已取消本次分析。', 'AbortError')
  const started = performance.now()
  const [task, mesh] = await Promise.all([getLandmarker(), getTopology()])
  if (signal?.aborted) throw new DOMException('已取消本次分析。', 'AbortError')
  const bitmap = await createImageBitmap(blob)
  try {
    if (signal?.aborted) throw new DOMException('已取消本次分析。', 'AbortError')
    const output = task.detect(bitmap)
    if (!output.faceLandmarks.length) throw new Error('没有检测到人脸，请换一张清晰的正面照片。')
    if (output.faceLandmarks.length !== 1) throw new Error('检测到多张人脸，请使用只有一人的照片。')
    const points = output.faceLandmarks[0]
    if (points.length < 468 || !Array.isArray(mesh.triangles) || mesh.triangles.length < 800) throw new Error('MediaPipe 面部几何资源不完整，请重试。')
    const toPhoto = (point) => [point.x * bitmap.width, point.y * bitmap.height, point.z * bitmap.width]
    const matrix = output.facialTransformationMatrixes?.[0]?.data
    const yaw = matrix?.length >= 16 ? Math.atan2(matrix[8], Math.hypot(matrix[0], matrix[4])) * 180 / Math.PI : null
    const inferenceMs = Math.round((performance.now() - started) * 10) / 10
    return {
      engine: 'MEDIAPIPE_FACE_GEOMETRY', width: bitmap.width, height: bitmap.height,
      vertices: points.slice(0, 468).map(toPhoto), triangles: mesh.triangles,
      landmarks: DLIB68.map((index) => toPhoto(points[index])), inferenceMs, requestMs: inferenceMs,
      detectionScore: 1, yaw, qualityIssues: checkCapture(bitmap, yaw), thirds: { status: 'unavailable' },
    }
  } finally { bitmap.close() }
}

export const __test__ = { DLIB68 }
