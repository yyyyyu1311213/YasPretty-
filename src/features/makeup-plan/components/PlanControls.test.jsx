import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PlanControls, { PlanOverview } from './PlanControls'
import { legacyToForm, toPlanPayload } from '../makeupPlanUtils'

describe('阶段八工作台控件', () => {
  const step = { id:'lips', category:'唇妆', primaryProductId:'one', alternativeProductIds:[] }
  it('shows a restore action without product or color controls for skipped steps', () => {
    const html = renderToStaticMarkup(<PlanControls step={{ ...step, status:'skipped' }} controls={{lockedSteps:[]}} />)
    expect(html).toContain('恢复唇妆')
    expect(html).not.toContain('换更便宜')
    expect(html).not.toContain('改为日常唇色')
  })
  it('disables edits on locked steps and retains the unlock control', () => {
    const html = renderToStaticMarkup(<PlanControls step={step} controls={{lockedSteps:['lips']}} />)
    expect(html).toContain('解除锁定唇妆')
    expect(html.match(/disabled=/g)).toHaveLength(3)
  })
  it('exposes retry and the existing version when an adjustment fails', () => {
    const controls = { error:'连接失败', retryAction:{type:'budget'}, lockedSteps:[] }
    const html = renderToStaticMarkup(<PlanOverview plan={{version:3,steps:[step]}} controls={controls} />)
    expect(html).toContain('第 3 版')
    expect(html).toContain('重试本次调整')
    expect(html).toContain('原方案仍可查看')
    expect(html).not.toContain('已更新')
  })
  it('sends explicit decimal zero and keeps base-only limits separate', () => {
    const payload=toPlanPayload({...legacyToForm(),budgetTotal:'0.00',baseBudget:'150'})
    expect(payload.userProfile).toMatchObject({budgetMode:'limited',budgetTotal:0,baseBudget:150})
    expect(payload.userProfile.itemBudget).toBeUndefined()
  })
})
