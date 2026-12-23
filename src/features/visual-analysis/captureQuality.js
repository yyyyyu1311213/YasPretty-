// Advisory capture checks only. These thresholds have not been calibrated on users.
export function captureIssues(rgba, width, height, yaw) {
  const issues = []
  if (!Number.isFinite(yaw) || Math.abs(yaw) > 30) issues.push('请正对镜头')
  if (!rgba || width < 3 || height < 3 || rgba.length !== width * height * 4) return [...issues, '画质无法确认']
  const gray = new Float32Array(width * height)
  let sum = 0
  for (let i = 0; i < gray.length; i++) {
    const offset = i * 4
    gray[i] = rgba[offset] * .299 + rgba[offset + 1] * .587 + rgba[offset + 2] * .114
    sum += gray[i]
  }
  if (sum / gray.length < 45) issues.push('照片整体偏暗')
  if (sum / gray.length > 220) issues.push('照片整体偏亮')
  let total = 0, squares = 0
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const edge = gray[i-1] + gray[i+1] + gray[i-width] + gray[i+width] - 4 * gray[i]
      total += edge
      squares += edge * edge
    }
  }
  const count = (width - 2) * (height - 2)
  if (squares / count - (total / count) ** 2 < 35) issues.push('照片可能模糊')
  return issues
}

export function checkCapture(bitmap, yaw) {
  const canvas = document.createElement('canvas')
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
    const width = canvas.width = Math.round(bitmap.width * scale)
    const height = canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')
    context.drawImage(bitmap, 0, 0, width, height)
    return captureIssues(context.getImageData(0, 0, width, height).data, width, height, yaw)
  } catch {
    return ['画质无法确认']
  } finally {
    canvas.width = canvas.height = 0
  }
}
