import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
const mocked = vi.hoisted(() => ({ detect: vi.fn(), close: vi.fn() }))
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  FaceLandmarker: { createFromOptions: async () => ({ detect: mocked.detect }) },
}))
import { reconstructMediaPipeFace } from './mediaPipeReconstruction'

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ triangles: Array(900).fill([0, 1, 2]) }) })))
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 360, height: 360, close: mocked.close })))
  mocked.close.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

describe('MediaPipe 单人结果边界', () => {
  it.each([0, 2])('refuses %i faces and releases its temporary image bitmap', async count => {
    mocked.detect.mockReturnValueOnce({ faceLandmarks: Array(count).fill([]) })
    await expect(reconstructMediaPipeFace(new Blob())).rejects.toThrow(count ? '多张人脸' : '没有检测到人脸')
    expect(mocked.close).toHaveBeenCalledOnce()
  })
  it('respects cancellation before creating or detecting any image', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(reconstructMediaPipeFace(new Blob(), controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    expect(createImageBitmap).not.toHaveBeenCalled()
  })
})
