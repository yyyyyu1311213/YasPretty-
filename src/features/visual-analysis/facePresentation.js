const TARGET_FACE_AREA = 0.18
const MAX_CANVAS_FILL = 0.92

export function getFaceRollCorrection(landmarks = []) {
  const eyeCenter = (a, b) => [
    (landmarks[a][0] + landmarks[b][0]) / 2,
    (landmarks[a][1] + landmarks[b][1]) / 2,
  ]
  if (![36, 39, 42, 45].every((index) => landmarks[index]?.slice(0, 2).every(Number.isFinite))) return 0

  const left = eyeCenter(36, 39)
  const right = eyeCenter(42, 45)
  const dx = right[0] - left[0]
  const dy = left[1] - right[1]
  if (Math.hypot(dx, dy) < 1e-6) return 0
  return -Math.atan2(dy, dx)
}

export function getProjectedFaceBounds(vertices, imageWidth, imageHeight, rotation = 0) {
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const [x, y] of vertices) {
    const sourceX = x - imageWidth / 2
    const sourceY = imageHeight / 2 - y
    const rotatedX = sourceX * cos - sourceY * sin
    const rotatedY = sourceX * sin + sourceY * cos
    bounds.minX = Math.min(bounds.minX, rotatedX)
    bounds.maxX = Math.max(bounds.maxX, rotatedX)
    bounds.minY = Math.min(bounds.minY, rotatedY)
    bounds.maxY = Math.max(bounds.maxY, rotatedY)
  }
  return bounds
}

export function getFaceDisplayScale(canvasWidth, canvasHeight, bounds) {
  const faceWidth = bounds.maxX - bounds.minX
  const faceHeight = bounds.maxY - bounds.minY
  const faceArea = faceWidth * faceHeight
  const canvasArea = canvasWidth * canvasHeight
  if (![faceArea, canvasArea].every(Number.isFinite) || faceArea <= 0 || canvasArea <= 0) return { x: 1, y: 1 }

  const targetScale = Math.sqrt(TARGET_FACE_AREA * canvasArea / faceArea)
  return {
    x: Math.min(targetScale, MAX_CANVAS_FILL * canvasWidth / faceWidth),
    y: Math.min(targetScale, MAX_CANVAS_FILL * canvasHeight / faceHeight),
  }
}
