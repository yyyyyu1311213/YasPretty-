import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { FaceAssistantCallout } from '../../visual-analysis/FaceStudy'
import { VisualAnalysisContext, visualFollowupPrompts } from './XiaoYAssistant'

const visualAnalysis = {
  schemaVersion: 'visual-analysis.v1',
  ruleVersion: 'face-features.v5',
  source: 'browser-local-face-analysis',
  features: {
    brow: { code: 'curved', label: '弯眉', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
    eyes: { code: 'almond', label: '杏仁眼', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
  },
  corrections: {},
  limitations: [],
}

describe('视觉分析与小Y的可见连接', () => {
  it('shows the imported feature tags, privacy boundary and concrete follow-up questions', () => {
    const markup = renderToStaticMarkup(<VisualAnalysisContext visualAnalysis={visualAnalysis} onChoose={vi.fn()} onClear={vi.fn()} />)
    expect(markup).toContain('已读取本次视觉分析')
    expect(markup).toContain('弯眉')
    expect(markup).toContain('杏仁眼')
    expect(markup).toContain('弯眉还能怎么画')
    expect(markup).toContain('不包含照片和原始关键点')
    expect(visualFollowupPrompts(visualAnalysis)).toEqual([
      '结合这些面部特征，给我一个日常妆容方向',
      '弯眉还能怎么画？给我日常和更有风格的两种建议',
      '杏仁眼怎么画眼妆？请把步骤说清楚',
    ])
  })

  it('suppresses automatic suggestions for an unknown or occluded correction', () => {
    const obscured = { ...visualAnalysis, qualityIssues: ['照片可能模糊'], features: {
      eyes: { code: 'occluded', label: '看不清或有遮挡', source: 'user', status: '用户修正' },
      brow: visualAnalysis.features.brow,
    } }
    expect(visualFollowupPrompts(obscured)).toEqual([])
  })

  it('places a prominent assistant callout before the long report and sends only the summary contract', () => {
    const onAskAssistant = vi.fn()
    const features = [{ id: 'brow', code: 'curved', value: '弯眉', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' }]
    const tree = <FaceAssistantCallout features={features} overrides={{}} onAskAssistant={onAskAssistant} />
    const markup = renderToStaticMarkup(tree)
    expect(markup).toContain('带着本次面部分析去问小Y')
    expect(markup).toContain('继续问小Y')
    expect(markup).toContain('不发送照片、原始关键点或三维网格')

    const button = FaceAssistantCallout({ features, overrides: {}, onAskAssistant }).props.children[1]
    button.props.onClick()
    expect(onAskAssistant).toHaveBeenCalledWith(expect.objectContaining({
      schemaVersion: 'visual-analysis.v1',
      features: { brow: expect.objectContaining({ code: 'curved', label: '弯眉' }) },
    }))
    expect(onAskAssistant.mock.calls[0][0]).not.toHaveProperty('photo')
    expect(onAskAssistant.mock.calls[0][0]).not.toHaveProperty('landmarks')
  })
})
