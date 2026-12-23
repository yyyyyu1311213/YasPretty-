import { describe, expect, it } from 'vitest'
import { captureIssues } from './captureQuality'

function frame(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) data.set([...pixel(i % width, Math.floor(i / width)), 255], i * 4)
  return data
}

describe('合成图像的保守拍摄提示', () => {
  it('marks low light, high brightness, blur and uncertain pose without claiming classification accuracy', () => {
    expect(captureIssues(frame(8, 8, () => [20, 20, 20]), 8, 8, 0)).toContain('照片整体偏暗')
    expect(captureIssues(frame(8, 8, () => [245, 245, 245]), 8, 8, 0)).toContain('照片整体偏亮')
    expect(captureIssues(frame(8, 8, () => [120, 120, 120]), 8, 8, 0)).toContain('照片可能模糊')
    expect(captureIssues(frame(8, 8, () => [120, 120, 120]), 8, 8, 31)).toContain('请正对镜头')
  })

  it('allows a synthetic clear frame and marks unavailable pixels as uncertain', () => {
    const clear = frame(64, 64, (x, y) => (x + y) % 2 ? [220, 120, 90] : [35, 65, 90])
    expect(captureIssues(clear, 64, 64, 0)).toEqual([])
    expect(captureIssues(null, 8, 8, 0)).toEqual(['画质无法确认'])
  })
})
