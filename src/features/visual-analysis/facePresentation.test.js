import { describe, expect, it } from 'vitest'
import { getFaceDisplayScale, getFaceRollCorrection, getProjectedFaceBounds } from './facePresentation'

describe('face model presentation correction', () => {
  it('levels the eye line while leaving incomplete landmarks unchanged', () => {
    const angle = Math.PI / 12
    const landmarks = Array.from({ length: 68 }, () => [0, 0])
    for (const [index, x] of [[36, 0], [39, 2], [42, 10], [45, 12]]) {
      landmarks[index] = [x, 20 - Math.tan(angle) * x]
    }
    const rotation = getFaceRollCorrection(landmarks)
    expect(rotation).toBeCloseTo(-angle)
    expect(getFaceRollCorrection([])).toBe(0)
  })

  it('scales the rotated face bounds to 18 percent of the 3D canvas area', () => {
    const vertices = [[20, 10], [80, 10], [80, 110], [20, 110]]
    const roll = Math.PI / 6
    const bounds = getProjectedFaceBounds(vertices, 100, 120, roll)
    const scale = getFaceDisplayScale(800, 600, bounds)
    const renderedArea = (bounds.maxX - bounds.minX) * scale.x * (bounds.maxY - bounds.minY) * scale.y
    expect(renderedArea / (800 * 600)).toBeCloseTo(0.18)
  })

  it('keeps unusually large faces inside the visible canvas', () => {
    const scale = getFaceDisplayScale(360, 430, { minX: 0, minY: 0, maxX: 1000, maxY: 1200 })
    expect(1000 * scale.x).toBeLessThanOrEqual(360 * 0.92)
    expect(1200 * scale.y).toBeLessThanOrEqual(430 * 0.92)
  })
})
