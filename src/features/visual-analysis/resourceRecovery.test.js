import { it, vi, expect, afterEach } from 'vitest'
const setup = vi.hoisted(() => vi.fn())
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: {forVisionTasks: setup},
  FaceLandmarker: {createFromOptions: async()=>({detect:()=>({faceLandmarks:[]})})},
}))
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();setup.mockReset()})
for(const fault of ['wasm','topology']) it('recovers after '+fault+' failure on explicit retry',async()=>{
  const { reconstructMediaPipeFace }=await import('./mediaPipeReconstruction')
  setup.mockResolvedValue({})
  if(fault==='wasm')setup.mockRejectedValueOnce(new Error('unavailable'))
  const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({triangles:[]})})
  if(fault==='topology')fetch.mockResolvedValueOnce({ok:false})
  vi.stubGlobal('fetch',fetch)
  const close=vi.fn()
  vi.stubGlobal('createImageBitmap',async()=>({close}))
  await expect(reconstructMediaPipeFace(new Blob())).rejects.toThrow(/加载/)
  expect(close).not.toHaveBeenCalled()
  await expect(reconstructMediaPipeFace(new Blob())).rejects.toThrow(/没有检测到人脸/)
  expect(close).toHaveBeenCalledOnce()
  expect(fault==='wasm'?setup:fetch).toHaveBeenCalledTimes(2)
})
it('stops before detection if permission is withdrawn while decoding',async()=>{
  const { reconstructMediaPipeFace }=await import('./mediaPipeReconstruction')
  const controller=new AbortController()
  const close=vi.fn()
  setup.mockResolvedValue({})
  vi.stubGlobal('fetch',async()=>({ok:true,json:async()=>({triangles:[]})}))
  vi.stubGlobal('createImageBitmap',async()=>{ controller.abort();return {close} })
  await expect(reconstructMediaPipeFace(new Blob(),controller.signal)).rejects.toMatchObject({name:'AbortError'})
  expect(close).toHaveBeenCalledOnce()
})
