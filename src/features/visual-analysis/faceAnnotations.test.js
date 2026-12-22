import { describe, expect, it } from 'vitest'
import { analyzeFaceFeatures, describeFaceFeatures, describeFaceContour } from './faceFeatures'
import { buildFaceMakeupReport, buildOverallMakeupPlan } from './faceMakeupReport'
import { __test__ as mediaPipeAdapterTest } from './mediaPipeReconstruction'

// Explicit geometric fixtures, not accuracy claims about real faces.
function face({ aperture = .28, jawHeight = 120, rightEyeOffset = 0, noseWidth = 40 } = {}) {
  const p = Array.from({ length: 68 }, () => [100, 100, 0])
  for (let i = 0; i < 17; i++) p[i] = [100 - 100 * Math.cos(i * Math.PI / 16), 80 + jawHeight * Math.sin(i * Math.PI / 16), 0]
  for (let i = 17; i <= 21; i++) p[i] = [30 + (i - 17) * 13.75, -6, 0]
  for (let i = 22; i <= 26; i++) p[i] = [115 + (i - 22) * 13.75, -6, 0]
  p[27] = [100, 30, 0]; p[30] = [100, 115, 0]
  p[31] = [100 - noseWidth / 2, 115, 0]; p[35] = [100 + noseWidth / 2, 115, 0]
  for (const [start, x, direction] of [[36, 40, 1], [42, 120 + rightEyeOffset, 1]]) {
    const h = 40 * aperture / 2
    ;[[x,60],[x+direction*12,60-h],[x+direction*28,60-h],[x+direction*40,60],[x+direction*28,60+h],[x+direction*12,60+h]].forEach((q,i) => { p[start+i]=[...q,0] })
  }
  p[48]=[70,150,0]; p[54]=[130,150,0]
  for (const [top, inside, bottom, innerBottom, x] of [[50,61,58,67,88],[51,62,57,66,100],[52,63,56,65,112]]) {
    p[top]=[x,144,0];p[inside]=[x,150,0];p[bottom]=[x,162,0];p[innerBottom]=[x,152,0]
  }
  return {landmarks:p,yaw:0,qualityIssues:[]}
}
const codes = (result) => Object.fromEntries(Object.entries(analyzeFaceFeatures(result)).map(([k,v])=>[k,v.code]))

describe('conservative face shape interpretation', () => {
  it('maps MediaPipe points into the exact dlib-68 semantic layout used by the rules', () => {
    expect(mediaPipeAdapterTest.DLIB68).toHaveLength(68)
    expect(new Set(mediaPipeAdapterTest.DLIB68).size).toBe(68)
    expect(mediaPipeAdapterTest.DLIB68.slice(0, 17)).toEqual([234,93,132,58,172,136,150,149,152,378,379,365,397,288,361,323,454])
    expect(mediaPipeAdapterTest.DLIB68.slice(17, 27)).toEqual([70,63,105,66,107,336,296,334,293,300])
    expect(mediaPipeAdapterTest.DLIB68.slice(27, 36)).toEqual([168,6,197,195,98,97,2,326,327])
    expect(mediaPipeAdapterTest.DLIB68.slice(36, 48)).toEqual([33,160,158,133,153,144,362,385,387,263,373,380])
    expect(mediaPipeAdapterTest.DLIB68.slice(48)).toEqual([61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146])
  })
  it('classifies brows, eye shape, eye spacing and nose; face shape stays self-selected', () => {
    expect(codes(face())).toMatchObject({brow:'straight',eyes:'almond',eyeSpacing:'narrow',nose:'narrow',lips:'lowerFull'})
    expect(codes(face({aperture:.38})).eyes).toBe('round')
    expect(codes(face({aperture:.20})).eyes).toBe('elongated')
    expect(codes(face({aperture:.23})).eyes).toBe('almond')
    expect(codes(face({aperture:.34})).eyes).toBe('almond')
    expect(describeFaceContour()).toMatchObject({code:'unknown',source:'unknown',value:'选择你的脸型'})
    expect(describeFaceContour('square')).toMatchObject({code:'square',source:'user',value:'方脸（自选）'})
    expect(describeFaceContour('invented').code).toBe('unknown')
  })
  it('classifies eye spacing as narrow or wide with a visible measurement', () => {
    expect(codes(face({rightEyeOffset:-10})).eyeSpacing).toBe('narrow')
    expect(codes(face({rightEyeOffset: 16})).eyeSpacing).toBe('narrow')
    expect(codes(face({rightEyeOffset: 24})).eyeSpacing).toBe('wide')
    expect(codes(face({aperture:.05,rightEyeOffset:24}))).toMatchObject({eyes:'elongated',eyeSpacing:'wide'})
    expect(describeFaceFeatures(face({rightEyeOffset:24})).find(x=>x.id==='eyeSpacing')).toMatchObject({
      value:'偏宽眼距', source:'geometry', reference:'眼距 / 平均眼宽 = 1.60（< 1.500 偏窄；≥ 1.500 偏宽）',
    })
  })
  it('classifies nose width as narrow or wide with a visible measurement', () => {
    expect(codes(face({noseWidth:30})).nose).toBe('narrow')
    expect(codes(face({noseWidth:34})).nose).toBe('narrow')
    expect(codes(face({noseWidth:50})).nose).toBe('wide')
    expect(describeFaceFeatures(face({noseWidth:50})).find(x=>x.id==='nose')).toMatchObject({
      value:'鼻翼偏宽', reference:'鼻翼宽 / 内眼角间距 = 1.25（< 1.050 偏窄；≥ 1.050 偏宽）',
    })
  })
  it('keeps names and references stable under translation, scaling and head roll', () => {
    const original=face(), angle=170*Math.PI/180
    const transformed={...original,landmarks:original.landmarks.map(([x,y,z])=>[3*(x*Math.cos(angle)-y*Math.sin(angle))+290,3*(x*Math.sin(angle)+y*Math.cos(angle))-85,z])}
    expect(analyzeFaceFeatures(transformed)).toEqual(analyzeFaceFeatures(original))
  })
  it('withholds unreliable eye types instead of forcing a name', () => {
    expect(codes(face({aperture:.32})).eyes).toBe('almond')
    expect(codes(face({aperture:.05})).eyes).toBe('elongated')
    const wink=face();wink.landmarks[41][1]=wink.landmarks[37][1];wink.landmarks[40][1]=wink.landmarks[38][1]
    expect(['elongated','elongatedUp','almond','round']).toContain(codes(wink).eyes)
  })
  it('distinguishes curved brows without changing other features', () => {
    const changed=face()
    for(const i of [18,20,23,25]) changed.landmarks[i][1]-=8
    for(const i of [19,24]) changed.landmarks[i][1]-=13
    for(const i of [50,51,52]) changed.landmarks[i][1]=135
    expect(codes(changed)).toMatchObject({brow:'curved',eyes:'almond',nose:'narrow'})
  })
  it('classifies brow geometry by its measured curve and direction', () => {
    const changed = face()
    for (const index of [18, 19, 20, 23, 24, 25]) changed.landmarks[index][1] = -12.6
    const brow = describeFaceFeatures(changed).find((entry) => entry.id === 'brow')
    expect(['straight','curved','rising']).toContain(brow.code)
    expect(brow.source).toBe('geometry')
    expect(brow.reason).toContain('弧度')
    expect(brow.reference).toContain('走向')
  })
  it('keeps measurable geometry when capture caveats exist, but rejects missing landmarks', () => {
    for(const input of [{...face(),yaw:31},{...face(),qualityIssues:['照片可能模糊']}]) {
      expect(Object.values(codes(input)).every(x=>x!=='unknown')).toBe(true)
      expect(analyzeFaceFeatures(input).eyes.reason).toContain('可能影响测量')
    }
    for(const input of [{...face(),landmarks:[]},{...face(),landmarks:Array.from({length:68},()=>[0,0,0])}]) {
      expect(Object.values(codes(input)).every(x=>x==='unknown')).toBe(true)
    }
  })
  it('shows results immediately and marks corrections as user choices', () => {
    expect(describeFaceFeatures(face()).find(x=>x.id==='eyes').code).toBe('almond')
    const corrected=describeFaceFeatures({...face(),yaw:40},{overrides:{eyes:'round',nose:'occluded',contour:'square',lips:'upperThin'}})
    expect(corrected.map(x=>x.id)).toEqual(['brow','eyes','eyeSpacing','nose','lips'])
    expect(corrected.find(x=>x.id==='eyes')).toMatchObject({code:'round',source:'user',value:'偏圆眼型（自选）'})
    expect(corrected.find(x=>x.id==='nose')).toMatchObject({code:'occluded',limited:true,reference:''})
    expect(describeFaceFeatures(face(),{overrides:{eyes:'invented'}}).find(x=>x.id==='eyes').code).toBe('almond')
  })
})

describe('local makeup report', () => {
  it('updates only relevant steps from corrections, including both face-layout steps', () => {
    const initial=buildFaceMakeupReport([...describeFaceFeatures(face()), describeFaceContour()])
    const changed=buildFaceMakeupReport([...describeFaceFeatures(face(),{overrides:{eyes:'round'}}), describeFaceContour('square')])
    expect(changed.filter((x,i)=>x.technique!==initial[i].technique).map(x=>x.id)).toEqual(['eyes','cheeks','contour'])
    expect(changed.find(x=>x.id==='eyes').source).toBe('依据你的选择')
    expect(changed.every(x=>x.technique && x.reason && x.basis)).toBe(true)
  })
  it('uses general advice for unknown/occluded features without resurrecting the estimate', () => {
    for(const choice of ['unknown','occluded']) {
      const entries=describeFaceFeatures(face(),{reviewed:true,overrides:{eyes:choice,contour:choice}})
      const report=buildFaceMakeupReport(entries)
      for(const id of ['eyes','cheeks','contour']) expect(report.find(x=>x.id===id).source).toBe('通用建议')
      expect(report.find(x=>x.id==='brow').source).toBe('依据照片估算')
    }
    expect(buildFaceMakeupReport(describeFaceFeatures(face())).some(x=>x.id==='lips')).toBe(true)
  })
  it('translates narrow and wide eye spacing into distinct makeup guidance', () => {
    const narrow = buildFaceMakeupReport(describeFaceFeatures(face({rightEyeOffset:-10})))
    const wide = buildFaceMakeupReport(describeFaceFeatures(face({rightEyeOffset:24})))
    expect(narrow.find((step)=>step.id==='eyeSpacing')).toMatchObject({
      basis:'偏窄眼距', source:'依据照片估算', style:'外侧轻延展的清透眼妆',
    })
    expect(wide.find((step)=>step.id==='eyeSpacing')).toMatchObject({
      basis:'偏宽眼距', source:'依据照片估算', style:'内侧柔和聚焦的眼妆',
    })
    expect(narrow.find((step)=>step.id==='eyeSpacing').technique).not.toBe(wide.find((step)=>step.id==='eyeSpacing').technique)
  })
  it('provides selectable technique variants and a coordinated overall look', () => {
    const features = [...describeFaceFeatures(face()), describeFaceContour('long')]
    const report = buildFaceMakeupReport(features)
    expect(report).toHaveLength(7)
    expect(report.every((step) => step.methods)).toBe(true)
    expect(report.find((step) => step.id === 'eyes').methods).toHaveLength(3)
    expect(report.find((step) => step.id === 'eyes').methods.map((method) => method.technique)).toEqual(expect.arrayContaining([
      expect.stringContaining('睫毛根部'), expect.stringContaining('瞳孔上方'),
    ]))
    const overall = buildOverallMakeupPlan(features, report)
    expect(overall.sequence).toHaveLength(9)
    expect(overall.balance).toEqual(expect.arrayContaining([expect.stringContaining('脸部修容 · 横向修容')]))
    const round = buildFaceMakeupReport([...describeFaceFeatures(face({ aperture: 0.38 })), describeFaceContour('round')])
    expect(round.find((step) => step.id === 'eyes').methods.map((method) => method.label)).not.toEqual(report.find((step) => step.id === 'eyes').methods.map((method) => method.label))
    expect(buildOverallMakeupPlan(features, report).title).not.toBe(buildOverallMakeupPlan([...describeFaceFeatures(face({ aperture: 0.38 })), describeFaceContour('round')], round).title)
  })
})
