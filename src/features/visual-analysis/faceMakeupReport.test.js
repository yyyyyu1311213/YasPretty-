import { describe, expect, it } from 'vitest'
import { FEATURE_OPTIONS } from './faceFeatures'
import { buildFaceMakeupReport, buildOverallMakeupPlan, FACE_LOOK_OPTIONS, resolveFaceMakeupMethods } from './faceMakeupReport'

const featuresFor = (overrides = {}) => Object.entries(FEATURE_OPTIONS).map(([id, options]) => {
  const code = overrides[id] || Object.keys(options)[0]
  return { id, code, value: options[code], source: 'user', limited: false }
})
const stepFor = (features, id) => buildFaceMakeupReport(features).find((step) => step.id === id)

describe('shape-specific makeup methods', () => {
  for (const [featureId, options] of Object.entries(FEATURE_OPTIONS)) {
    for (const stepId of featureId === 'contour' ? ['cheeks', 'contour'] : [featureId]) {
      it(`offers different labels and placement for every ${stepId} shape`, () => {
        const routes = Object.keys(options).map((code) => stepFor(featuresFor({ [featureId]: code }), stepId).methods)
        for (const methods of routes) {
          expect(methods).toHaveLength(3)
          for (const key of ['id', 'label', 'technique']) expect(new Set(methods.map((method) => method[key])).size).toBe(3)
          expect(methods.every((method) => method.reason && method.finish)).toBe(true)
        }
        for (let index = 0; index < 3; index++) {
          for (const key of ['id', 'label', 'technique']) expect(new Set(routes.map((methods) => methods[index][key])).size).toBe(routes.length)
        }
      })
    }
  }
  it('resets a selected method when the corrected shape changes', () => {
    const old = stepFor(featuresFor({ brow: 'curved' }), 'brow').methods[2]
    const report = buildFaceMakeupReport(featuresFor({ brow: 'straight' }))
    expect(resolveFaceMakeupMethods(report, { brow: old.id })[0].selectedMethod).toEqual(report[0].methods[0])
  })
  it('uses generic methods for missing, occluded, unknown and limited features', () => {
    for (const features of [[], featuresFor().map((entry) => ({ ...entry, limited: true })), featuresFor().map((entry) => ({ ...entry, code: 'occluded' })), featuresFor().map((entry) => ({ ...entry, code: 'unknown' }))]) {
      const report = buildFaceMakeupReport(features)
      expect(report.every((step) => step.source === '通用建议')).toBe(true)
      expect(report.flatMap((step) => step.methods).every((method) => method.id.includes('-general-'))).toBe(true)
      expect(buildOverallMakeupPlan(features).basis).toHaveLength(0)
    }
  })
  it('coordinates wide spacing with every eye shape', () => {
    for (const eyes of Object.keys(FEATURE_OPTIONS.eyes)) {
      const features = featuresFor({ eyes, eyeSpacing: 'wide' })
      expect(stepFor(features, 'eyes').methods.every((method) => method.id.endsWith('-wide'))).toBe(true)
      expect(buildOverallMakeupPlan(features).pairings[1].detail).toContain('眼尾不额外拉长')
    }
  })
  it('balances narrow spacing and long eyes without additional tail extension', () => {
    for (const eyes of ['elongated', 'elongatedUp']) {
      const methods = stepFor(featuresFor({ eyes, eyeSpacing: 'narrow' }), 'eyeSpacing').methods
      expect(methods.map((method) => method.label)).toEqual(['眼头减色', '外侧分量', '中央提翘'])
      expect(methods[1].technique).toContain('眼尾长度保持原样')
    }
  })
})

describe('complete makeup coordination', () => {
  it('uses the exact selected technique in each local and overall step, including nose and contour', () => {
    const features = featuresFor()
    const report = buildFaceMakeupReport(features)
    for (let index = 0; index < 3; index++) {
      const choices = Object.fromEntries(report.map((step) => [step.id, step.methods[index].id]))
      const resolved = resolveFaceMakeupMethods(report, choices)
      const overall = buildOverallMakeupPlan(features, report, choices)
      expect(overall.sequence).toHaveLength(9)
      for (const step of resolved) {
        expect(step.technique).toBe(step.methods[index].technique)
        expect(step.finish).toBe(step.methods[index].finish)
        expect(overall.sequence.find((item) => item.id === step.id).detail).toBe(step.technique)
        expect(overall.balance).toContain(`${step.title} · ${step.selectedMethod.label}`)
      }
    }
  })
  it('lets preference control colours independently of facial shape', () => {
    for (const look of FACE_LOOK_OPTIONS) {
      const plan = buildOverallMakeupPlan(featuresFor(), undefined, {}, look.id)
      const other = buildOverallMakeupPlan(featuresFor({ contour: 'long', eyes: 'elongated', nose: 'wide' }), undefined, {}, look.id)
      expect(plan.palette).toBe(other.palette)
      expect(plan.colours).toEqual(other.colours)
      expect(plan.lookId).toBe(look.id)
    }
    const plans = FACE_LOOK_OPTIONS.map((look) => buildOverallMakeupPlan([], undefined, {}, look.id))
    expect(new Set(plans.map((plan) => plan.palette)).size).toBe(3)
    expect(new Set(plans.map((plan) => plan.emphasis)).size).toBe(3)
    expect(buildOverallMakeupPlan([], undefined, {}, 'invalid').lookId).toBe('natural')
  })
  it('generates complete plans across all 576 supported combinations', () => {
    let count = 0
    for (const brow of Object.keys(FEATURE_OPTIONS.brow))
      for (const eyes of Object.keys(FEATURE_OPTIONS.eyes))
        for (const eyeSpacing of Object.keys(FEATURE_OPTIONS.eyeSpacing))
          for (const nose of Object.keys(FEATURE_OPTIONS.nose))
            for (const lips of Object.keys(FEATURE_OPTIONS.lips))
              for (const contour of Object.keys(FEATURE_OPTIONS.contour)) {
                const plan = buildOverallMakeupPlan(featuresFor({ brow, eyes, eyeSpacing, nose, lips, contour }))
                expect(plan.sequence).toHaveLength(9)
                expect(plan.sequence.every((step) => step.detail && step.title && !step.detail.includes('undefined'))).toBe(true)
                count++
              }
    expect(count).toBe(576)
  })
})
